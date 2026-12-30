/* Based on PearPlayer.js © Pear Limited and snowinszu */
/**
 * Created by Tim on 17-6-6.
 */

module.exports = PearPlayer;

var md5 = require('blueimp-md5');
var Dispatcher = require('./lib/dispatcher');
var HttpDownloader = require('./lib/http-downloader');
var RTCDownloader = require('./lib/webrtc-downloader-bin');
var getPeerId = require('./lib/peerid-generator');
var url = require('url');
var File = require('./lib/file');
var nodeFilter = require('./lib/node-filter');
var inherits = require('inherits');
var EventEmitter = require('events').EventEmitter;
var Set = require('./lib/set');
var WebTorrent = require('./lib/pear-torrent');

var BLOCK_LENGTH = 32 * 1024;

inherits(PearPlayer, EventEmitter);

function PearPlayer(selector, token, opts) {
    var self = this;
    if (!(self instanceof PearPlayer)) return new PearPlayer(selector, token, opts);
    // if (!(self instanceof PearPlayer)) return new PearPlayer(selector, opts);
    if (typeof token === 'object') return PearPlayer(selector, '', token);
    EventEmitter.call(self);
    opts = opts || {};
    self.video = document.querySelector(selector);
    // token = '';
    if (typeof selector !== 'string') throw new Error('video selector must be a string!');
    // if (typeof token !== 'string') throw new Error('token must be a string!');
    // if (!(opts.type && opts.type === 'mp4')) throw new Error('only mp4 is supported!');
    if (!((opts.src && typeof opts.src === 'string') || self.video.src)) throw new Error('video src is not valid!');
    // if (!(config.token && typeof config.token === 'string')) throw new Error('token is not valid!');

    self.selector = selector;
    self.src = opts.src || self.video.src;
    self.urlObj = url.parse(self.src);
    self.token = token;
    self.useMonitor = (opts.useMonitor === true)? true : false;
    self.useTorrent = (opts.useTorrent === false)? false : true;
    self.magnetURI = opts.magnetURI || undefined;
    self.torrentMetaUrl = opts.torrentMetaUrl;
    self.iceServers = opts.iceServers || [];
    self.trackers = opts.trackers && Array.isArray(opts.trackers) && opts.trackers.length > 0 ? opts.trackers : null;
    // trackers 是 P2P 唯一发现源（私有 tracker 带票注入）：非数组/空数组/含非字符串任一命中即禁用 torrent 路径
    if (!Array.isArray(opts.trackers) || opts.trackers.length === 0 || opts.trackers.some(function (tracker) { return typeof tracker !== 'string'; })) {
        self.useTorrent = false;
        console.warn('PearPlayer: trackers must be a non-empty array of strings, useTorrent disabled');
    }
    self.autoPlay = (opts.autoplay === false)? false : true;
    self.dataChannels = opts.dataChannels || 2;
    self.peerId = getPeerId();
    self.isPlaying = false;
    self.fileLength = 0;
    self.nodes = [];
    self.websocket = null;
    self.dispatcher = null;
    self.JDMap = {};                           //根据dc的peer_id来获取jd的map
    self.nodeSet = new Set();                  //保存node的set
    self.file = null;
    self.dispatcherConfig = {

        chunkSize: opts.chunkSize && (opts.chunkSize%BLOCK_LENGTH === 0 ? opts.chunkSize : Math.ceil(opts.chunkSize/BLOCK_LENGTH)*BLOCK_LENGTH),   //每个chunk的大小,默认1M
        interval: opts.interval,     //滑动窗口的时间间隔,单位毫秒,默认10s,
        slideInterval: opts.slideInterval,
        auto: opts.auto,
        useMonitor: self.useMonitor
    };
    // console.log('self.dispatcherConfig:'+self.dispatcherConfig.chunkSize);

    self._start();

}

PearPlayer.prototype._start = function () {
    var self = this;
    if (!getBrowserRTC()) {
        self.emit('exception', {errCode: 1, errMsg: 'This browser do not support WebRTC communication'});
        alert('This browser do not support WebRTC communication');
    }

    // 直接路径：以自身 src 作唯一 server 节点跑 nodeFilter 取 HEAD fileLength，不经任何外部节点服务
    nodeFilter([{uri: self.src, type: 'server'}], function (nodes, fileLength) {            //筛选出可用的节点,以及回调文件大小

        var length = nodes.length;
        console.log('nodes:'+JSON.stringify(nodes));

        if (length) {
            self.fileLength = fileLength;
            console.log('nodeFilter fileLength:'+fileLength);
            self._startPlaying(nodes);
        } else {
            self.emit('exception', {errCode: 2, errMsg: 'Access video source fail'});
        }
    });
};

PearPlayer.prototype._getNodes = function (token, cb) {
    // 私有部署无 Pear 云节点列表服务；保留 (token, cb) 回调形态：cb(null) 使 needmorenodes 链路置 noMoreNodes=true
    if (cb) cb(null);
};

PearPlayer.prototype._fallBack = function (url) {
    window.__pearFallbackInvoked = (window.__pearFallbackInvoked||0)+1;
    var self = this;

    if (this.isPlaying) return;
    if (url) {
        this.video.src = url;
    } else {
        this.video.src = this.src;
    }
    if (this.autoPlay) {
        this.video.play();
    }

    // nodeFilter([{uri: this.src, type: 'server'}], function (nodes, fileLength) {            //筛选出可用的节点,以及回调文件大小
    //
    //     var length = nodes.length;
    //     console.log('nodes:'+JSON.stringify(nodes));
    //
    //     if (length) {
    //         self.fileLength = fileLength;
    //         console.log('nodeFilter fileLength:'+fileLength);
    //         self._startPlaying(nodes);
    //     } else {
    //         // self._fallBack();
    //         self.emit('exception', {errCode: 2, errMsg: 'Access video source fail'});
    //     }
    // });

    this.isPlaying = true;
};

PearPlayer.prototype.initDC = function (message) {
    var self = this;

    var dc_config = {
        peer_id: self.peerId,
        chunkSize: 32*1024,
        host: self.urlObj.host,
        uri: self.urlObj.path,
        useMonitor: self.useMonitor
    };

    var jd = new RTCDownloader(dc_config);
    jd.messageFromDC(message)
    jd.on('signal',function (message) {
        console.log('[jd] signal:' + JSON.stringify(message));
        self.websocket.send(JSON.stringify(message));
    });
    jd.on('connect',function () {
        // if (!self.isPlaying) {
        //
        //     self._startPlaying(self.fileLength, self.nodes);
        // }
        self.dispatcher.addDataChannel(jd);
        // if (self.websocket) {
        //     self.websocket.close();
        // }
    });

    return jd;
};

PearPlayer.prototype._startPlaying = function (nodes) {
    var self = this;
    console.log('start playing');
    self.dispatcherConfig.initialDownloaders = [];
    for (var i=0;i<nodes.length;++i) {
        var node = nodes[i];
        var hd = new HttpDownloader(node.uri, node.type);
        self.dispatcherConfig.initialDownloaders.push(hd);
    }
    self.dispatcherConfig.fileSize = self.fileLength;
    // self.dispatcherConfig.sortedURIs = nodes;
    var fileConfig = {
        length: self.fileLength,
        offset: 0,
        name: self.urlObj.path,
        elem: self.selector
    };

    var d = new Dispatcher(self.dispatcherConfig);
    self.dispatcher = d;

    //{errCode: 1, errMsg: 'This browser do not support WebRTC communication'}
    d.once('ready', function (chunks) {

        self.emit('begin', self.fileLength, chunks);

    });

    var file = new File(d, fileConfig);

    self.file = file;

    file.once('canplay', function () {
        self.emit('canplay');
        // console.log('66666666666666 canplay');
        // if (self.autoPlay) {
        //     self.video.play();
        // }
    });

    file.renderTo(self.selector, {autoplay: self.autoPlay});
    // file.renderTo(self.selector, {autoplay: false});

    self.isPlaying = true;

    d.on('error', function () {
        console.log('dispatcher error!');
        // d.destroy();
        // self._fallBack();
        // var hd = new HttpDownloader(self.src, 'server');
        // // d.addNodes([{uri: self.src, type: 'server'}]);
        // d.addNode(hd);
    });

    d.on('loadedmetadata', function () {

        if (self.useTorrent && (self.magnetURI || self.torrentMetaUrl)) {
            // opts 不在 _startPlaying 作用域内：iceServers 在构造器解析为 self.iceServers（C1）
            var client = new WebTorrent({rtcConfig: {iceServers: self.iceServers}});
            client.on('error', function () {

            });
            // 原 magnet 分支抽成函数，供 torrentMetaUrl 失败时回退复用（彩排 G2）
            var addMagnet = function () {
                console.log('magnetURI:'+self.magnetURI);
                client.add(self.magnetURI, {
                        announce: self.trackers || [],
                        store: d.store,
                        bitfield: d.bitfield
                    },
                    function (torrent) {
                        console.log('Torrent:', torrent);

                        d.addTorrent(torrent);
                    }
                );
            };
            if (self.torrentMetaUrl) {
                // torrentMetaUrl 优先于 magnetURI：fetch .torrent 的 ArrayBuffer 走 client.add(buffer)（C1）
                fetch(self.torrentMetaUrl).then(function (r) {
                    return r.arrayBuffer();
                }).then(function (buf) {
                    // A2-01: pear 改版 Torrent 不建默认 store（lib/lib/torrent.js:96 只读 opts.store），
                    // 裸 buffer 必须带 store/bitfield 并经回调接入 dispatcher，否则 _verifyPieces 调 self.store.get 直接 TypeError
                    client.add(Buffer.from(buf), {
                            announce: self.trackers || [],
                            store: d.store,
                            bitfield: d.bitfield
                        },
                        function (torrent) {
                            console.log('Torrent:', torrent);

                            d.addTorrent(torrent);
                        }
                    );
                }).catch(function () {
                    // 回退结构（彩排 G2）：有 magnetURI 重走原 magnet 分支；无则 console.warn 不建 torrent（HTTP 源照常播）
                    if (self.magnetURI) {
                        addMagnet();
                    } else {
                        console.warn('PearPlayer: torrentMetaUrl fetch failed, no magnetURI fallback, HTTP playback continues');
                    }
                });
            } else {
                addMagnet();
            }
        }
    });

    d.on('needmorenodes', function () {
        console.log('request more nodes');
        self._getNodes(self.token, function (nodes) {
            console.log('_getNodes:'+JSON.stringify(nodes));
            if (nodes) {
                // d.addNodes(nodes);
                for (var i=0;i<nodes.length;++i) {
                    var node = nodes[i];
                    var hd = new HttpDownloader(node.uri, node.type);
                    d.addNode(hd);
                }
            } else {
                d.noMoreNodes = true;
            }
        });

    });
    d.on('needsource', function () {

        if (!self.nodeSet.has(self.src)) {
            var hd = new HttpDownloader(self.src, 'server');
            d.addNode(hd);
            console.log('dispatcher add source:'+self.src);
            self.nodeSet.add(self.src);
        }


    });

    d.on('needmoredatachannels', function () {
        console.log('request more datachannels');
        if (self.websocket && self.websocket.readyState === WebSocket.OPEN) {

            var hash = md5(self.urlObj.host + self.urlObj.path);
            self.websocket.push(JSON.stringify({
                "action": "get",
                "peer_id": self.peerId,
                "host": self.urlObj.host,
                "uri": self.urlObj.path,
                "md5": hash
            }));
        }
    });
    d.once('done', function () {

        self.emit('done');
    });
    d.on('downloaded', function (downloaded) {

        self.emit('progress', downloaded);
    });
    d.on('fograte', function (fogRate) {

        self.emit('fograte', fogRate);
    });

    d.on('bitfieldchange', function (bitfield) {

        self.emit('bitfieldchange', bitfield, d.chunks);
    });
    d.on('fogspeed', function (speed) {

        self.emit('fogspeed', speed);
    });
    d.on('cloudspeed', function (speed) {

        self.emit('cloudspeed', speed);
    });
    d.on('buffersources', function (bufferSources) {       //s: server   n: node  d: data channel  b: browser

        self.emit('buffersources', bufferSources);
    });
    d.on('sourcemap', function (sourceType, index) {       //s: server   n: node  d: data channel  b: browser

        self.emit('sourcemap', sourceType, index);
    });
    d.on('traffic', function (mac, size, type) {

        self.emit('traffic', mac, size, type);
    });
};

function getBrowserRTC () {
    if (typeof window === 'undefined') return null;
    var wrtc = {
        RTCPeerConnection: window.RTCPeerConnection || window.mozRTCPeerConnection ||
        window.webkitRTCPeerConnection,
    };
    if (!wrtc.RTCPeerConnection) return null;
    return wrtc
}


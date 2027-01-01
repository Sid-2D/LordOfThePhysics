// Always shows the 1280x720 game in landscape. On a phone held upright the game is
// turned 90 degrees, so it fills the screen even when the phone's rotation is locked.
(function () {
    var W = 1280, H = 720, scale = 1, left = 0, top = 0, turned = false;

    function fit() {
        var stage = document.getElementById('stage'), w = window.innerWidth, h = window.innerHeight;
        if (!stage) return; // Resized before the page finished loading
        turned = h > w && window.matchMedia('(pointer: coarse)').matches;
        scale = turned ? Math.min(h / W, w / H) : Math.min(w / W, h / H);
        // Screen position of the game's top-left corner.
        left = turned ? (w + H * scale) / 2 : (w - W * scale) / 2;
        top = turned ? (h - W * scale) / 2 : (h - H * scale) / 2;
        stage.style.transform =
            'translate(' + left + 'px,' + top + 'px) ' + (turned ? 'rotate(90deg) ' : '') + 'scale(' + scale + ')';
    }

    // Phaser doesn't know about the transform, so give it touch positions in game coordinates.
    var move = Phaser.Pointer.prototype.move;
    Phaser.Pointer.prototype.move = function (event, fromClick) {
        var dx = event.clientX - left, dy = event.clientY - top;
        var x = (turned ? dy : dx) / scale, y = (turned ? -dx : dy) / scale;
        var offset = this.game.scale.offset, ratio = this.game.input.scale;
        var pos = { pageX: x / ratio.x + offset.x, pageY: y / ratio.y + offset.y };
        return move.call(this, new Proxy(event, {
            get: function (e, key) {
                if (key in pos) return pos[key];
                var value = e[key];
                return typeof value === 'function' ? value.bind(e) : value;
            }
        }), fromClick);
    };

    window.addEventListener('resize', fit);
    window.addEventListener('DOMContentLoaded', fit);
})();

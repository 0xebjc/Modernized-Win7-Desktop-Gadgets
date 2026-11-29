// Earth3D - script replacement for the Flash movie (Earth3D.swf) used by the
// original Earth Phase gadget. Windows 11 rebuild, 2026.
//
// The original gadget talked to the Flash movie through five calls:
//     setSunPosition, setLatLon, setAmbientLightLevel, setQuality, setSurface
// This file provides an object with the same five calls, so the rest of the
// gadget (settings, sun position, rise/set times) works as before. The globe is
// drawn pixel by pixel onto an HTML canvas. The Earth pictures are stored as
// plain data inside the files in the "textures" folder, so nothing is loaded
// from the internet and no plug-in is involved.
//
// Extra, as in the original: hold the mouse button on the globe and drag to
// turn it; let go and it returns to the current view.
//
// Deliberately written in old-style JavaScript so it runs in the gadget host.

var Earth3D = (function () {

	var PI = Math.PI;
	var DEG = PI / 180;

	// Fraction of the gadget square that the globe fills (diameter)
	var GLOBE_FILL = 0.94;

	// How wide the dusk/dawn band is. Values are the cosine of the angle between
	// a point and the Sun: 0 is exactly on the day/night line.
	var TWILIGHT_START = -0.10;   // fully dark beyond this
	var TWILIGHT_END = 0.20;      // fully lit beyond this

	var CLOUD_STRENGTH = 0.85;    // 1 = solid white clouds
	var LIGHTS_FLOOR = 10;        // ignore the faint glow in the night picture
	var LIGHTS_GAIN = 2.2;        // brightness of city lights

	// The night side is drawn a little brighter than the raw "shadow density"
	// value, so that land and cloud stay faintly visible as in the original.
	var AMBIENT_GAIN = 2;

	var SNAP_BACK_MS = 450;       // time to swing back after a drag

	var hasTyped = (typeof Uint8Array != "undefined");

	var canvas = null;
	var ctx = null;
	var size = 0;                 // canvas width and height in pixels
	var textures = {};            // name_resolution -> {w, h, ch, data}
	var requested = {};           // texture files already asked for
	var onError = null;

	var state = {
		sunLat: 0, sunLon: 0,     // where the Sun is overhead (degrees, east positive)
		viewLat: 0, viewLon: 0,   // centre of the view asked for by the gadget
		ambient: 0.05,            // brightness of the night side; 999 = no shading
		map: 0,                   // 0 default, 1 topographic, 2 sea floor
		clouds: false,
		lights: false,
		background: [0, 0, 0]     // colour the globe's edge is blended with
	};

	// View actually drawn. Differs from state.view* while dragging / swinging back.
	var shown = { lat: 0, lon: 0, active: false };
	var drag = { on: false, startX: 0, startY: 0, startLat: 0, startLon: 0 };
	var snapTimer = null;

	// ------------------------------------------------------------- textures

	var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
	var b64Lookup = null;

	function decodeBase64(text, byteCount) {
		var i, n = text.length;
		if (b64Lookup === null) {
			b64Lookup = [];
			for (i = 0; i < 128; i++) b64Lookup[i] = 0;
			for (i = 0; i < 64; i++) b64Lookup[B64.charCodeAt(i)] = i;
		}
		var out = hasTyped ? new Uint8Array(byteCount) : new Array(byteCount);
		var o = 0;
		for (i = 0; i + 3 < n + 1 && o < byteCount; i += 4) {
			var a = b64Lookup[text.charCodeAt(i)];
			var b = b64Lookup[text.charCodeAt(i + 1)];
			var c = b64Lookup[text.charCodeAt(i + 2)];
			var d = b64Lookup[text.charCodeAt(i + 3)];
			out[o++] = (a << 2) | (b >> 4);
			if (o < byteCount) out[o++] = ((b & 15) << 4) | (c >> 2);
			if (o < byteCount) out[o++] = ((c & 3) << 6) | d;
		}
		return out;
	}

	// Called by each file in the textures folder when it has loaded.
	function registerTexture(name, w, h, channels, base64) {
		textures[name + "_" + w] = {
			w: w, h: h, ch: channels,
			data: decodeBase64(base64, w * h * channels)
		};
		draw();
	}

	// Small globes use the 512-wide pictures, larger ones the 1024-wide pictures.
	function textureWidth() {
		return (size <= 220) ? 512 : 1024;
	}

	function getTexture(name) {
		var key = name + "_" + textureWidth();
		if (textures[key])
			return textures[key];
		if (!requested[key]) {
			requested[key] = true;
			var s = document.createElement("script");
			s.type = "text/javascript";
			s.src = "textures/" + key + ".js";
			document.getElementsByTagName("head")[0].appendChild(s);
		}
		return null;
	}

	// --------------------------------------------------------------- drawing

	function clamp01(v) {
		return v < 0 ? 0 : (v > 1 ? 1 : v);
	}

	// Fills an RGBA pixel array (n x n) with the globe.
	//   out      array of n*n*4 values
	//   n        width and height
	//   o        { viewLat, viewLon, sunLat, sunLon, ambient, background,
	//              map, lights, clouds, smooth }   (map/lights/clouds are textures)
	function renderGlobe(out, n, o) {
		var cx = n / 2, cy = n / 2;
		var R = n * GLOBE_FILL / 2;
		var lat0 = o.viewLat * DEG, lon0 = o.viewLon * DEG;

		// Unit vectors, Earth-fixed axes (x through 0N 0E, y through 0N 90E, z north)
		var cX = Math.cos(lat0) * Math.cos(lon0), cY = Math.cos(lat0) * Math.sin(lon0), cZ = Math.sin(lat0);   // towards viewer
		var eX = -Math.sin(lon0), eY = Math.cos(lon0);                                                           // screen right
		var nX = -Math.sin(lat0) * Math.cos(lon0), nY = -Math.sin(lat0) * Math.sin(lon0), nZ = Math.cos(lat0); // screen up

		var sLat = o.sunLat * DEG, sLon = o.sunLon * DEG;
		var sX = Math.cos(sLat) * Math.cos(sLon), sY = Math.cos(sLat) * Math.sin(sLon), sZ = Math.sin(sLat);

		var map = o.map, lights = o.lights, clouds = o.clouds;
		var mW = map.w, mH = map.h, mD = map.data, mC = map.ch;
		var shading = (o.ambient < 100);
		var ambient = shading ? Math.min(o.ambient * AMBIENT_GAIN, 0.9) : 1;
		var smooth = o.smooth;
		var bgR = o.background[0], bgG = o.background[1], bgB = o.background[2];
		var twilightSpan = TWILIGHT_END - TWILIGHT_START;

		var px, py, p = 0;
		for (py = 0; py < n; py++) {
			var rowY = (cy - (py + 0.5)) / R;
			for (px = 0; px < n; px++, p += 4) {
				var x = ((px + 0.5) - cx) / R;
				var y = rowY;
				var r2 = x * x + y * y;
				var r = Math.sqrt(r2);

				// How much of this pixel lies on the globe (smooths the round edge)
				var cover = (1 - r) * R + 0.5;
				if (cover <= 0) {
					out[p] = 0; out[p + 1] = 0; out[p + 2] = 0; out[p + 3] = 0;
					continue;
				}
				if (cover > 1) cover = 1;

				var z = (r2 < 1) ? Math.sqrt(1 - r2) : 0;
				if (r2 > 1) { x /= r; y /= r; }

				// Point on the Earth under this pixel
				var X = x * eX + y * nX + z * cX;
				var Y = x * eY + y * nY + z * cY;
				var Z = y * nZ + z * cZ;
				if (Z > 1) Z = 1; else if (Z < -1) Z = -1;

				// Position in the flat world pictures (0..1 across, 0..1 down)
				var u = Math.atan2(Y, X) / (2 * PI) + 0.5;
				var v = 0.5 - Math.asin(Z) / PI;

				var red, green, blue;
				var fx = u * mW - 0.5, fy = v * mH - 0.5;
				var i;

				if (smooth) {
					var x0 = Math.floor(fx), y0 = Math.floor(fy);
					var tx = fx - x0, ty = fy - y0;
					var x1 = x0 + 1, y1 = y0 + 1;
					if (x0 < 0) x0 += mW;
					if (x1 >= mW) x1 -= mW;
					if (y0 < 0) y0 = 0;
					if (y1 >= mH) y1 = mH - 1;
					var i00 = (y0 * mW + x0) * mC, i10 = (y0 * mW + x1) * mC;
					var i01 = (y1 * mW + x0) * mC, i11 = (y1 * mW + x1) * mC;
					var w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
					red = mD[i00] * w00 + mD[i10] * w10 + mD[i01] * w01 + mD[i11] * w11;
					green = mD[i00 + 1] * w00 + mD[i10 + 1] * w10 + mD[i01 + 1] * w01 + mD[i11 + 1] * w11;
					blue = mD[i00 + 2] * w00 + mD[i10 + 2] * w10 + mD[i01 + 2] * w01 + mD[i11 + 2] * w11;
				}
				else {
					var xi = Math.floor(fx + 0.5), yi = Math.floor(fy + 0.5);
					if (xi < 0) xi += mW; else if (xi >= mW) xi -= mW;
					if (yi < 0) yi = 0; else if (yi >= mH) yi = mH - 1;
					i = (yi * mW + xi) * mC;
					red = mD[i]; green = mD[i + 1]; blue = mD[i + 2];
				}

				// Clouds: a grey picture, white where there is cloud
				var cloud = 0;
				if (clouds) {
					var cxi = Math.floor(u * clouds.w), cyi = Math.floor(v * clouds.h);
					if (cxi >= clouds.w) cxi = clouds.w - 1;
					if (cyi >= clouds.h) cyi = clouds.h - 1;
					cloud = clouds.data[cyi * clouds.w + cxi] / 255 * CLOUD_STRENGTH;
					red += (255 - red) * cloud;
					green += (255 - green) * cloud;
					blue += (255 - blue) * cloud;
				}

				if (shading) {
					// 1 when the Sun is overhead, 0 on the day/night line, negative at night
					var sun = X * sX + Y * sY + Z * sZ;
					var t = clamp01((sun - TWILIGHT_START) / twilightSpan);
					var lit = t * t * (3 - 2 * t);
					var k = ambient + (1 - ambient) * lit * (0.82 + 0.18 * (sun > 0 ? sun : 0));
					red *= k; green *= k; blue *= k;

					if (lights && lit < 1) {
						var lxi = Math.floor(u * lights.w), lyi = Math.floor(v * lights.h);
						if (lxi >= lights.w) lxi = lights.w - 1;
						if (lyi >= lights.h) lyi = lights.h - 1;
						i = (lyi * lights.w + lxi) * lights.ch;
						var glow = (1 - lit) * (1 - cloud * 0.7) * LIGHTS_GAIN;
						var lr = lights.data[i] - LIGHTS_FLOOR;
						var lg = lights.data[i + 1] - LIGHTS_FLOOR;
						var lb = lights.data[i + 2] - LIGHTS_FLOOR;
						if (lr > 0) red += lr * glow;
						if (lg > 0) green += lg * glow;
						if (lb > 0) blue += lb * glow;
					}
				}

				// The edge of the globe is blended with the background colour, so
				// every pixel is either fully solid or fully empty - never half
				// see-through (half see-through pixels are what gadgets draw badly).
				if (cover < 1) {
					red = red * cover + bgR * (1 - cover);
					green = green * cover + bgG * (1 - cover);
					blue = blue * cover + bgB * (1 - cover);
				}

				out[p] = red > 255 ? 255 : red;
				out[p + 1] = green > 255 ? 255 : green;
				out[p + 2] = blue > 255 ? 255 : blue;
				out[p + 3] = 255;
			}
		}
	}

	function draw() {
		if (ctx === null || size < 8)
			return;

		var map = getTexture("map" + state.map);
		var lights = state.lights ? getTexture("lights") : null;
		var clouds = state.clouds ? getTexture("clouds") : null;

		// Wait until every picture that is needed has arrived; each one calls
		// draw() again when it loads.
		if (map === null || (state.lights && lights === null) || (state.clouds && clouds === null))
			return;

		try {
			var image = ctx.createImageData(size, size);
			renderGlobe(image.data, size, {
				viewLat: shown.active ? shown.lat : state.viewLat,
				viewLon: shown.active ? shown.lon : state.viewLon,
				sunLat: state.sunLat,
				sunLon: state.sunLon,
				ambient: state.ambient,
				background: state.background,
				map: map,
				lights: lights,
				clouds: clouds,
				smooth: !drag.on      // quicker, rougher drawing while dragging
			});
			ctx.putImageData(image, 0, 0);
		}
		catch (e) {
			if (onError) onError("Drawing failed: " + (e.message || e));
		}
	}

	// ------------------------------------------------------ drag to turn

	function eventOf(e) {
		return e || window.event;
	}

	function stopEvent(e) {
		if (e.preventDefault) e.preventDefault();
		e.returnValue = false;
		return false;
	}

	function onMouseDown(e) {
		e = eventOf(e);
		if (snapTimer !== null) { clearInterval(snapTimer); snapTimer = null; }
		drag.on = true;
		drag.startX = e.clientX;
		drag.startY = e.clientY;
		drag.startLat = shown.active ? shown.lat : state.viewLat;
		drag.startLon = shown.active ? shown.lon : state.viewLon;
		shown.lat = drag.startLat;
		shown.lon = drag.startLon;
		shown.active = true;
		if (canvas.setCapture) canvas.setCapture();
		return stopEvent(e);
	}

	function onMouseMove(e) {
		if (!drag.on)
			return true;
		e = eventOf(e);
		var R = size * GLOBE_FILL / 2;
		var degreesPerPixel = (180 / PI) / R;
		var lat = drag.startLat + (e.clientY - drag.startY) * degreesPerPixel;
		if (lat > 89) lat = 89;
		if (lat < -89) lat = -89;
		shown.lat = lat;
		shown.lon = drag.startLon - (e.clientX - drag.startX) * degreesPerPixel;
		draw();
		return stopEvent(e);
	}

	function onMouseUp(e) {
		if (!drag.on)
			return true;
		drag.on = false;
		if (canvas.releaseCapture) canvas.releaseCapture();
		swingBack();
		return true;
	}

	// Smoothly returns from the dragged view to the real one.
	function swingBack() {
		var fromLat = shown.lat, fromLon = shown.lon;
		var started = new Date().getTime();

		// Take the short way round in longitude
		var dLon = state.viewLon - fromLon;
		dLon = dLon - 360 * Math.round(dLon / 360);

		if (snapTimer !== null) clearInterval(snapTimer);
		snapTimer = setInterval(function () {
			var t = (new Date().getTime() - started) / SNAP_BACK_MS;
			if (t >= 1) {
				clearInterval(snapTimer);
				snapTimer = null;
				shown.active = false;
				draw();
				return;
			}
			var ease = t * t * (3 - 2 * t);
			shown.lat = fromLat + (state.viewLat - fromLat) * ease;
			shown.lon = fromLon + dLon * ease;
			draw();
		}, 30);
	}

	// ------------------------------------------------------------ public

	return {
		// Returns true when the canvas is usable.
		init: function (canvasElement, errorCallback) {
			onError = errorCallback || null;
			canvas = canvasElement;
			if (!canvas || !canvas.getContext)
				return false;
			ctx = canvas.getContext("2d");
			if (!ctx || !ctx.createImageData)
				return false;

			canvas.onmousedown = onMouseDown;
			canvas.ondragstart = function () { return false; };
			canvas.onselectstart = function () { return false; };
			document.onmousemove = onMouseMove;
			document.onmouseup = onMouseUp;
			return true;
		},

		// Pixel size of the (square) drawing
		setSize: function (pixels) {
			pixels = Math.round(pixels);
			if (pixels === size || ctx === null)
				return;
			size = pixels;
			canvas.width = size;
			canvas.height = size;
			canvas.style.width = size + "px";
			canvas.style.height = size + "px";
			draw();
		},

		// Colour behind the globe, used to smooth its edge: "RRGGBB" or "#RRGGBB"
		setBackground: function (hex) {
			hex = ("" + hex).replace("#", "");
			if (hex.length === 6) {
				state.background = [
					parseInt(hex.substr(0, 2), 16) || 0,
					parseInt(hex.substr(2, 2), 16) || 0,
					parseInt(hex.substr(4, 2), 16) || 0];
			}
		},

		// --- the five calls the Flash movie used to provide ---

		setSunPosition: function (lat, lon) {
			state.sunLat = lat;
			state.sunLon = lon;
		},

		// Sets the centre of the view and redraws.
		setLatLon: function (lat, lon) {
			if (lat > 90) lat = 90;
			if (lat < -90) lat = -90;
			state.viewLat = lat;
			state.viewLon = lon;
			draw();
		},

		setAmbientLightLevel: function (level) {
			state.ambient = level;
		},

		// Kept so the gadget code needs no change; drawing quality is fixed.
		setQuality: function (quality) {
		},

		// map: 0 default, 1 topographic, 2 sea floor. "Real" (internet) clouds are
		// not available offline, so they are shown as the built-in clouds.
		setSurface: function (map, clouds, realClouds, lights) {
			map = parseInt(map, 10);
			if (isNaN(map) || map < 0 || map > 2) map = 0;
			state.map = map;
			state.clouds = !!clouds;
			state.lights = !!lights;
		},

		redraw: draw,
		registerTexture: registerTexture,

		// For testing outside the gadget
		_renderGlobe: renderGlobe,
		_decodeBase64: decodeBase64
	};
})();

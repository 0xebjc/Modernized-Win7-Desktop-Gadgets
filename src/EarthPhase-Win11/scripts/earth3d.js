// Earth3D - script replacement for the Flash movie (Earth3D.swf) used by the
// original Earth Phase gadget. Windows 11 rebuild, 2026.
//
// How it works: the gadget host only offers an old page engine with no drawing
// surface, so the globe is calculated pixel by pixel here, saved as a small
// picture file in the gadget's own folder and shown in an <img>.
// The file is a .bmp normally, or a .png when the background is see-through
// (a .png can mark the pixels around the globe as see-through; it costs a
// little more time to make).
// The Earth pictures are text files in the textures folder (see
// _build/build_textures.py); they are flat world maps with 180 West at the left.
//
// This file is written in old-style JavaScript on purpose (old script engine).
//
// Calls kept from the Flash movie: setSunPosition, setLatLon,
// setAmbientLightLevel, setQuality, setSurface.

var Earth3D = (function () {

	var PI = Math.PI;
	var DEG = PI / 180;

	// Fraction of the gadget square that the globe fills (diameter)
	var GLOBE_FILL = 0.99;

	// How wide the dusk/dawn band is. Values are the cosine of the angle between
	// a point and the Sun: 0 is exactly on the day/night line.
	var TWILIGHT_START = -0.10;   // fully dark beyond this
	var TWILIGHT_END = 0.20;      // fully lit beyond this

	var CLOUD_STRENGTH = 0.85;    // 1 = solid white clouds

	// What makes the globe look round instead of flat:
	var SUN_FALLOFF = 0.34;       // daylight is brightest under the Sun and this much dimmer towards the day/night line
	var EDGE_DARKENING = 0.20;    // the globe's rim is this much darker than its middle
	var SHINE = 0.30;             // brightness of the Sun's glint (0 = none); strongest on the sea
	var SHINE_SIZE = 14;          // larger = smaller, tighter glint
	var LIGHTS_FLOOR = 10;        // ignore the faint glow in the night picture
	var LIGHTS_GAIN = 2.2;        // brightness of city lights

	// The night side is drawn a little brighter than the raw "shadow density"
	// value, so that land and cloud stay faintly visible as in the original.
	var AMBIENT_GAIN = 2;

	// After a drag the globe stays where it was left for a moment, then swings
	// back to the normal view. Change the first number to taste (milliseconds).
	var SNAP_BACK_DELAY_MS = 4000;   // pause before swinging back
	var SNAP_BACK_MS = 900;          // time the swing itself takes

	// Drawing takes real time in the old script engine.
	// The normal picture is always calculated at full size, a few rows at a
	// time with short breaks in between, so the desktop never freezes.
	// While dragging, a smaller picture is calculated in one go and stretched.
	var SLICE_MS = 35;            // work time per slice of the normal picture
	var SLICE_GAP_MS = 10;        // break between slices
	var DRAG_BUDGET_MS = 130;     // time allowed for each picture while dragging
	var DRAG_FULL_FROM = 0.7;     // if that allows at least this share of the full size, draw full size
	var DRAG_STILL_MS = 180;      // mouse held still this long while dragging: draw the sharp picture
	var FIRST_BUDGET_MS = 300;    // quick first picture after the gadget starts
	var MIN_DRAW_SIZE = 32;

	// Colour of the night side: the map is multiplied by these (red, green,
	// blue) on top of the "shadow density" setting. 1,1,1 = plain darkening.
	// textures/config.js can change it with Earth3D.setNightTint.
	var nightTint = [1, 1, 1];

	var box = null;               // the element that holds the two pictures
	var imgs = [null, null];      // two pictures, shown in turn (no flicker)
	var front = 0;                // which of the two is visible
	var folder = "";              // where the picture files are written
	var files = ["", ""];         // file currently behind each picture
	var frameNo = 0;
	var size = 0;                 // width and height on screen, in pixels
	var textures = {};            // name_resolution -> {w, h, ch, text}
	var requested = {};           // texture files already asked for
	var monthly = false;          // true = the default map has one picture per month
	var largeLights = false;      // true = there is a 2048 wide city lights picture
	var largeMaps = false;        // true = the monthly maps also come 2048 wide
	var month = 1;                // month being shown, 1..12
	var onError = null;

	var speed = 30;               // pixels calculated per millisecond (measured)
	var busy = false;             // a picture is being made or loaded
	// Time measurements of the last picture, for the optional on-screen readout
	// (switched on by Earth3D.setTimings in textures/config.js).
	var timing = { decode: 0, calc: 0, save: 0, show: 0, s: 0, quick: false, smooth: false };
	var onTimings = null;
	var job = null;               // the picture being calculated in slices
	var jobTimer = null;
	var again = false;            // another draw was asked for meanwhile
	var failed = false;

	var state = {
		sunLat: 0, sunLon: 0,     // where the Sun is overhead (degrees, east positive)
		viewLat: 0, viewLon: 0,   // centre of the view asked for by the gadget
		ambient: 0.05,            // brightness of the night side; 999 = no shading
		map: 0,                   // 0 default, 1 topographic, 2 sea floor
		clouds: false,
		lights: false,
		background: [0, 0, 0],    // colour around the globe
		transparent: false        // true = nothing drawn around the globe
	};

	// View actually drawn. Differs from state.view* while dragging / swinging back.
	var shown = { lat: 0, lon: 0, active: false };
	var drag = { on: false, startX: 0, startY: 0, startLat: 0, startLon: 0 };
	var snapTimer = null;
	var holdTimer = null;         // the pause before swinging back
	var stillTimer = null;        // notices the mouse being held still during a drag
	var dragStill = false;

	// ------------------------------------------------- base64 (text <-> bytes)

	var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
	var CH = [];                  // 0..63 -> character
	var VAL = [];                 // character code -> 0..63
	(function () {
		var i;
		for (i = 0; i < 128; i++) VAL[i] = 0;
		for (i = 0; i < 64; i++) {
			CH[i] = B64.charAt(i);
			VAL[B64.charCodeAt(i)] = i;
		}
	})();

	function bytesToBase64(bytes) {
		var out = [], i, n = bytes.length;
		for (i = 0; i + 2 < n; i += 3) {
			var a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
			out.push(CH[a >> 2] + CH[((a & 3) << 4) | (b >> 4)] + CH[((b & 15) << 2) | (c >> 6)] + CH[c & 63]);
		}
		if (n - i === 1) {
			a = bytes[i];
			out.push(CH[a >> 2] + CH[(a & 3) << 4] + "==");
		}
		else if (n - i === 2) {
			a = bytes[i]; b = bytes[i + 1];
			out.push(CH[a >> 2] + CH[((a & 3) << 4) | (b >> 4)] + CH[(b & 15) << 2] + "=");
		}
		return out.join("");
	}

	// ------------------------------------------- check sums needed by .png files

	var CRC = [];
	(function () {
		var n, k, c;
		for (n = 0; n < 256; n++) {
			c = n;
			for (k = 0; k < 8; k++)
				c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
			CRC[n] = c;
		}
	})();

	// Continues a check sum over bytes[from..to-1]. Start with -1; the final
	// value is the result with all bits flipped.
	function crcAdd(crc, bytes, from, to) {
		for (var i = from; i < to; i++)
			crc = CRC[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
		return crc;
	}

	function fourBytes(v) {
		return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
	}

	// One block of a .png file: length, name, content, check sum.
	function pngChunk(name, content) {
		var body = [name.charCodeAt(0), name.charCodeAt(1), name.charCodeAt(2), name.charCodeAt(3)].concat(content);
		return fourBytes(content.length).concat(body, fourBytes(~crcAdd(-1, body, 0, body.length)));
	}

	// ------------------------------------------------------------- textures

	// Called by the files in the textures folder.
	function registerTexture(name, w, h, channels, base64) {
		textures[name + "_" + w] = { w: w, h: h, ch: channels, text: base64, data: null };
		draw();
	}

	// Turns a picture's text into a plain list of numbers, which is much quicker
	// to read from while drawing. Done once per picture.
	//   colour picture: one number per pixel, red*65536 + green*256 + blue
	//   grey picture:   one number per pixel, 0-255
	function decodeTexture(t) {
		var started = new Date().getTime();
		var text = t.text, n = t.w * t.h;
		var data = new Array(n);
		var i = 0, p = 0, a, b, c, d;
		if (t.ch === 3) {
			// every pixel is exactly four characters
			for (p = 0; p < n; p++) {
				a = VAL[text.charCodeAt(i)]; b = VAL[text.charCodeAt(i + 1)];
				c = VAL[text.charCodeAt(i + 2)]; d = VAL[text.charCodeAt(i + 3)];
				data[p] = (a << 18) | (b << 12) | (c << 6) | d;
				i += 4;
			}
		}
		else {
			// three pixels per four characters
			var whole = n - (n % 3);
			while (p < whole) {
				a = VAL[text.charCodeAt(i)]; b = VAL[text.charCodeAt(i + 1)];
				c = VAL[text.charCodeAt(i + 2)]; d = VAL[text.charCodeAt(i + 3)];
				data[p] = (a << 2) | (b >> 4);
				data[p + 1] = ((b & 15) << 4) | (c >> 2);
				data[p + 2] = ((c & 3) << 6) | d;
				i += 4; p += 3;
			}
			if (p < n) {
				a = VAL[text.charCodeAt(i)]; b = VAL[text.charCodeAt(i + 1)];
				data[p] = (a << 2) | (b >> 4);
				if (p + 1 < n) {
					c = VAL[text.charCodeAt(i + 2)];
					data[p + 1] = ((b & 15) << 4) | (c >> 2);
				}
			}
		}
		t.data = data;
		t.text = "";
		timing.decode += new Date().getTime() - started;
	}

	// Name of the map picture to use. With monthly pictures the default map is
	// "map0m01" (January) to "map0m12" (December).
	function mapName() {
		if (state.map === 0 && monthly)
			return "map0m" + (month < 10 ? "0" : "") + month;
		return "map" + state.map;
	}

	// Forgets the monthly pictures of other months, to free their memory.
	function dropOtherMonths() {
		var keep = mapName() + "_", key;
		for (key in textures) {
			if (key.indexOf("map0m") === 0 && key.indexOf(keep) !== 0) {
				delete textures[key];
				delete requested[key];
			}
		}
	}

	function textureWidth(name) {
		// Large globes use 2048 wide pictures where the gadget carries them
		if (size > 300) {
			if (name === "lights" && largeLights) return 2048;
			if (name.indexOf("map0m") === 0 && largeMaps) return 2048;
		}
		return (size <= 220) ? 512 : 1024;
	}

	function getTexture(name) {
		var key = name + "_" + textureWidth(name);
		if (textures[key]) {
			if (textures[key].data === null)
				decodeTexture(textures[key]);
			return textures[key];
		}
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

	// Smooth reading of a colour picture: blends the four picture pixels around
	// the position (u across, v down, both 0..1). Result in sR, sG, sB.
	var sR = 0, sG = 0, sB = 0;
	function sampleSmooth(D, W, H, u, v) {
		var fx = u * W - 0.5, fy = v * H - 0.5;
		var x0 = Math.floor(fx), y0 = Math.floor(fy);
		var tx = fx - x0, ty = fy - y0;
		var x1 = x0 + 1, y1 = y0 + 1;
		if (x0 < 0) x0 += W;                 // the picture wraps round the globe
		if (x1 >= W) x1 -= W;
		if (y0 < 0) y0 = 0;
		if (y1 >= H) y1 = H - 1;
		var p00 = D[y0 * W + x0], p10 = D[y0 * W + x1];
		var p01 = D[y1 * W + x0], p11 = D[y1 * W + x1];
		var w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
		sR = (p00 >> 16) * w00 + (p10 >> 16) * w10 + (p01 >> 16) * w01 + (p11 >> 16) * w11;
		sG = ((p00 >> 8) & 255) * w00 + ((p10 >> 8) & 255) * w10 + ((p01 >> 8) & 255) * w01 + ((p11 >> 8) & 255) * w11;
		sB = (p00 & 255) * w00 + (p10 & 255) * w10 + (p01 & 255) * w01 + (p11 & 255) * w11;
	}

	// Describes one picture to calculate.
	//   s   size of the square holding the globe, in pixels
	//   W   width and height of the picture: s rounded up to a multiple of 4
	//       (.bmp) or of 3 (.png), which keeps the file text simple to build
	//   o   { viewLat, viewLon, sunLat, sunLon, ambient, background, transparent,
	//         smooth, map, lights, clouds }
	// With o.transparent the result is a .png whose pixels around the globe are
	// see-through; otherwise a .bmp filled with the background colour.
	function newPicture(s, W, o) {
		return { s: s, W: W, o: o, line: 0, rows: null, crc: -1, s1: 1, s2: 0, done: false, text: "" };
	}

	// Calculates up to maxRows more rows of a picture. When the last row is
	// done, pic.done is true and pic.text holds the picture file as base64 text.
	function renderPicture(pic, maxRows) {
		var s = pic.s, W = pic.W, o = pic.o;
		var png = !!o.transparent;
		var smooth = !!o.smooth;      // blend neighbouring map pixels (clearer, slower)
		var tR = nightTint[0], tG = nightTint[1], tB = nightTint[2];
		var half = W / 2;
		var R = s * GLOBE_FILL / 2;
		var lat0 = o.viewLat * DEG, lon0 = o.viewLon * DEG;

		// Unit vectors, Earth-fixed axes (x through 0N 0E, y through 0N 90E, z north)
		var cX = Math.cos(lat0) * Math.cos(lon0), cY = Math.cos(lat0) * Math.sin(lon0), cZ = Math.sin(lat0);   // towards viewer
		var eX = -Math.sin(lon0), eY = Math.cos(lon0);                                                           // screen right
		var nX = -Math.sin(lat0) * Math.cos(lon0), nY = -Math.sin(lat0) * Math.sin(lon0), nZ = Math.cos(lat0); // screen up

		var sLat = o.sunLat * DEG, sLon = o.sunLon * DEG;
		var sX = Math.cos(sLat) * Math.cos(sLon), sY = Math.cos(sLat) * Math.sin(sLon), sZ = Math.sin(sLat);

		// Direction halfway between the Sun and the viewer: where the surface faces
		// it, sunlight is mirrored towards the viewer (the Sun's glint).
		var hX = sX + cX, hY = sY + cY, hZ = sZ + cZ;
		var hLen = Math.sqrt(hX * hX + hY * hY + hZ * hZ);
		var shineOn = (SHINE > 0 && hLen > 0.2);
		if (shineOn) { hX /= hLen; hY /= hLen; hZ /= hLen; }

		var mW = o.map.w, mH = o.map.h, mT = o.map.data;
		var hasClouds = !!o.clouds, cW = 0, cH = 0, cT = "";
		if (hasClouds) { cW = o.clouds.w; cH = o.clouds.h; cT = o.clouds.data; }
		var hasLights = !!o.lights, lW = 0, lH = 0, lT = "";
		if (hasLights) { lW = o.lights.w; lH = o.lights.h; lT = o.lights.data; }

		var shading = (o.ambient < 100);
		var ambient = shading ? Math.min(o.ambient * AMBIENT_GAIN, 0.9) : 1;
		var bgR = o.background[0], bgG = o.background[1], bgB = o.background[2];
		if (png) { bgR = 0; bgG = 0; bgB = 0; }   // the globe's rim fades to black
		var twilightSpan = TWILIGHT_END - TWILIGHT_START;
		var twoPi = 2 * PI;

		// The four characters that one background pixel becomes in the file
		var bgText = CH[bgB >> 2] + CH[((bgB & 3) << 4) | (bgG >> 4)] + CH[((bgG & 15) << 2) | (bgR >> 6)] + CH[bgR & 63];

		var rows = pic.rows, row, rb, q, crc = pic.crc, s1 = pic.s1, s2 = pic.s2;
		var rowBytes = 4 * W + 1;          // .png: one marker value, then 4 values per pixel
		if (rows !== null) {
			// continuing: the start of the file has been written already
		}
		else if (png) {
			// .png start: signature, size block, a 2-value filler block (makes the
			// start a multiple of 3 values long), then the start of the picture block
			var idat = [73, 68, 65, 84, 120, 1];
			var start = [137, 80, 78, 71, 13, 10, 26, 10].concat(
				pngChunk("IHDR", fourBytes(W).concat(fourBytes(W), [8, 6, 0, 0, 0])),
				pngChunk("eaRt", [0, 0]),
				fourBytes(2 + W * (rowBytes + 5) + 4),
				idat);
			crc = crcAdd(crc, idat, 0, idat.length);
			rows = [bytesToBase64(start)];
		}
		else {
			// .bmp start: 24-bit picture, W x W, rows stored bottom first
			var dataBytes = W * W * 3, fileBytes = 54 + dataBytes;
			var head = [66, 77,
				fileBytes & 255, (fileBytes >> 8) & 255, (fileBytes >> 16) & 255, (fileBytes >> 24) & 255,
				0, 0, 0, 0, 54, 0, 0, 0,
				40, 0, 0, 0,
				W & 255, (W >> 8) & 255, 0, 0,
				W & 255, (W >> 8) & 255, 0, 0,
				1, 0, 24, 0, 0, 0, 0, 0,
				dataBytes & 255, (dataBytes >> 8) & 255, (dataBytes >> 16) & 255, (dataBytes >> 24) & 255,
				19, 11, 0, 0, 19, 11, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
			rows = [bytesToBase64(head)];
		}

		var px, py, line, i, a, b, c, d;
		var lastLine = pic.line + maxRows;
		if (lastLine > W) lastLine = W;
		for (line = pic.line; line < lastLine; line++) {
			py = png ? line : W - 1 - line;      // .png stores the top row first
			var rowY = (half - (py + 0.5)) / R;
			if (png) {
				// Each row is its own "stored" block: 5 values of block header,
				// then the row marker (0), then the pixels
				rb = [(line === W - 1) ? 1 : 0, rowBytes & 255, rowBytes >> 8, (~rowBytes) & 255, ((~rowBytes) >> 8) & 255, 0];
				q = 6;
			}
			else
				row = [];
			for (px = 0; px < W; px++) {
				var x = ((px + 0.5) - half) / R;
				var y = rowY;
				var r2 = x * x + y * y;

				// How much of this pixel lies on the globe (smooths the round edge).
				// A see-through picture has no half see-through pixels: a pixel
				// is either part of the globe or not drawn at all.
				var r = Math.sqrt(r2);
				var cover = (r2 >= 1.2) ? 0 : (1 - r) * R + 0.5;
				if (cover <= 0 || (png && cover < 0.5)) {
					if (png) { rb[q] = 0; rb[q + 1] = 0; rb[q + 2] = 0; rb[q + 3] = 0; q += 4; }
					else row[px] = bgText;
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
				var u = Math.atan2(Y, X) / twoPi + 0.5;
				var v = 0.5 - Math.asin(Z) / PI;

				// Map colour: each pixel of the map is four characters of its text
				var xi, yi, red, green, blue;
				if (smooth) {
					sampleSmooth(mT, mW, mH, u, v);
					red = sR; green = sG; blue = sB;
				}
				else {
					xi = Math.floor(u * mW); yi = Math.floor(v * mH);
					if (xi >= mW) xi = mW - 1; else if (xi < 0) xi = 0;
					if (yi >= mH) yi = mH - 1; else if (yi < 0) yi = 0;
					i = mT[yi * mW + xi];
					red = i >> 16; green = (i >> 8) & 255; blue = i & 255;
				}

				// Clouds: a grey picture (one value per pixel), white where there is cloud
				var cloud = 0;
				if (hasClouds) {
					xi = Math.floor(u * cW); yi = Math.floor(v * cH);
					if (xi >= cW) xi = cW - 1; else if (xi < 0) xi = 0;
					if (yi >= cH) yi = cH - 1; else if (yi < 0) yi = 0;
					cloud = cT[yi * cW + xi] / 255 * CLOUD_STRENGTH;
					red += (255 - red) * cloud;
					green += (255 - green) * cloud;
					blue += (255 - blue) * cloud;
				}

				if (shading) {
					// 1 when the Sun is overhead, 0 on the day/night line, negative at night
					var sun = X * sX + Y * sY + Z * sZ;
					var t = (sun - TWILIGHT_START) / twilightSpan;
					if (t < 0) t = 0; else if (t > 1) t = 1;
					var lit = t * t * (3 - 2 * t);
					// Share of full daylight, and what is left for the (tinted) night side
					var day = lit * ((1 - SUN_FALLOFF) + SUN_FALLOFF * (sun > 0 ? sun : 0)) * ((1 - EDGE_DARKENING) + EDGE_DARKENING * z);
					var dark = ambient * (1 - day);

					// the Sun's glint: a soft bright spot, mostly on water (blue areas), dimmed by cloud
					var shine = 0;
					if (shineOn && lit > 0)
					{
						var facing = X * hX + Y * hY + Z * hZ;
						if (facing > 0.7)
						{
							var water = (blue - red) / 90;
							if (water < 0.25) water = 0.25; else if (water > 1) water = 1;
							shine = Math.pow(facing, SHINE_SIZE) * SHINE * water * lit * (1 - cloud * 0.6) * 255;
						}
					}
					red = red * (day + dark * tR) + shine;
					green = green * (day + dark * tG) + shine;
					blue = blue * (day + dark * tB) + shine;

					if (hasLights && lit < 1) {
						var lr, lg, lb;
						if (smooth) {
							sampleSmooth(lT, lW, lH, u, v);
							lr = sR - LIGHTS_FLOOR; lg = sG - LIGHTS_FLOOR; lb = sB - LIGHTS_FLOOR;
						}
						else {
							xi = Math.floor(u * lW); yi = Math.floor(v * lH);
							if (xi >= lW) xi = lW - 1; else if (xi < 0) xi = 0;
							if (yi >= lH) yi = lH - 1; else if (yi < 0) yi = 0;
							i = lT[yi * lW + xi];
							lr = (i >> 16) - LIGHTS_FLOOR; lg = ((i >> 8) & 255) - LIGHTS_FLOOR; lb = (i & 255) - LIGHTS_FLOOR;
						}
						var glow = (1 - lit) * (1 - cloud * 0.7) * LIGHTS_GAIN;
						if (lr > 0) red += lr * glow;
						if (lg > 0) green += lg * glow;
						if (lb > 0) blue += lb * glow;
					}
				}

				// The edge of the globe is blended into the background colour
				if (cover < 1) {
					red = red * cover + bgR * (1 - cover);
					green = green * cover + bgG * (1 - cover);
					blue = blue * cover + bgB * (1 - cover);
				}

				red = red > 255 ? 255 : (red | 0);
				green = green > 255 ? 255 : (green | 0);
				blue = blue > 255 ? 255 : (blue | 0);

				if (png) {
					rb[q] = red; rb[q + 1] = green; rb[q + 2] = blue; rb[q + 3] = 255; q += 4;
				}
				else {
					// Stored blue, green, red: three values become four characters
					row[px] = CH[blue >> 2] + CH[((blue & 3) << 4) | (green >> 4)] + CH[((green & 15) << 2) | (red >> 6)] + CH[red & 63];
				}
			}

			if (png) {
				// Check sums over this row, then its values as text
				crc = crcAdd(crc, rb, 0, q);
				for (i = 5; i < q; i++) { s1 += rb[i]; s2 += s1; }
				s1 %= 65521; s2 %= 65521;
				row = [];
				for (i = 0; i < q; i += 3) {
					a = rb[i]; b = rb[i + 1]; c = rb[i + 2];
					row.push(CH[a >> 2] + CH[((a & 3) << 4) | (b >> 4)] + CH[((b & 15) << 2) | (c >> 6)] + CH[c & 63]);
				}
			}
			rows.push(row.join(""));
		}

		pic.line = lastLine;
		pic.rows = rows;
		pic.crc = crc; pic.s1 = s1; pic.s2 = s2;
		if (lastLine < W)
			return;

		if (png) {
			// .png end: check sum of the pixels, check sum of the block, end block
			var sum = [(s2 >> 8) & 255, s2 & 255, (s1 >> 8) & 255, s1 & 255];
			crc = crcAdd(crc, sum, 0, 4);
			rows.push(bytesToBase64(sum.concat(fourBytes(~crc), pngChunk("IEND", []))));
		}
		pic.text = rows.join("");
		pic.rows = null;
		pic.done = true;
	}

	// Writes base64 text to a file as real bytes.
	function saveBase64(path, base64) {
		var xml = new ActiveXObject("Microsoft.XMLDOM");
		var node = xml.createElement("b");
		node.dataType = "bin.base64";
		node.text = base64;
		var stream = new ActiveXObject("ADODB.Stream");
		stream.Type = 1;      // bytes
		stream.Open();
		stream.Write(node.nodeTypedValue);
		stream.SaveToFile(path, 2);   // 2 = replace
		stream.Close();
	}

	function deleteFile(path) {
		if (!path) return;
		try {
			new ActiveXObject("Scripting.FileSystemObject").DeleteFile(path, true);
		}
		catch (e) {
		}
	}

	// Removes picture files left behind by an earlier run.
	function deleteOldFrames() {
		try {
			var fso = new ActiveXObject("Scripting.FileSystemObject");
			var list = new Enumerator(fso.GetFolder(folder).Files);
			for (; !list.atEnd(); list.moveNext()) {
				var name = "" + list.item().Name;
				if (/^frame\d+\.(bmp|png)$/i.test(name))
					deleteFile(folder + "\\" + name);
			}
		}
		catch (e) {
		}
	}

	function fail(text) {
		failed = true;
		busy = false;
		if (onError) onError(text);
	}

	function finished() {
		busy = false;
		if (again) {
			again = false;
			setTimeout(draw, 1);
		}
	}

	// Saves a finished picture to a file and shows it.
	//   s, W   as in newPicture
	function showPicture(pic, seeThrough) {
		var s = pic.s, W = pic.W;
		var step = "saving the picture file";
		try {
			frameNo++;
			var path = folder + "\\frame" + frameNo + (seeThrough ? ".png" : ".bmp");
			var saveStart = new Date().getTime();
			saveBase64(path, pic.text);
			pic.text = "";
			var showStart = new Date().getTime();
			timing.save = showStart - saveStart;
			timing.s = s;
			timing.smooth = !!pic.o.smooth;

			step = "showing the picture";
			var back = 1 - front;
			var img = imgs[back];
			var scale = size / s;
			// A stretched see-through picture must not be smoothed: smoothing
			// would create half see-through pixels round the globe.
			img.style.msInterpolationMode = seeThrough ? "nearest-neighbor" : "bicubic";
			img.style.width = Math.round(W * scale) + "px";
			img.style.height = Math.round(W * scale) + "px";
			img.style.left = Math.round(-(W - s) / 2 * scale) + "px";
			img.style.top = Math.round(-(W - s) / 2 * scale) + "px";
			img.onload = function () {
				img.onload = null;
				img.onerror = null;
				imgs[back].style.visibility = "visible";
				imgs[front].style.visibility = "hidden";
				deleteFile(files[front]);
				files[front] = "";
				files[back] = path;
				front = back;
				timing.show = new Date().getTime() - showStart;
				if (onTimings)
					onTimings((timing.quick ? "quick " : "full ") + timing.s + " of " + size + " px"
						+ (timing.smooth ? " smooth" : "") + "<br/>calc " + timing.calc + " save " + timing.save
						+ " show " + timing.show + " ms<br/>decode " + timing.decode + " ms, speed " + Math.round(speed));
				finished();
			};
			img.onerror = function () {
				fail("Earth Phase: the picture file could not be shown.<br/>" + path);
			};
			img.src = path;
		}
		catch (e) {
			fail("Earth Phase: problem while " + step + ":<br/>" + (e.message || e));
		}
	}

	// Calculates the next few rows of the normal (full size) picture.
	function continueJob() {
		jobTimer = null;
		if (job === null)
			return;
		// Something changed meanwhile (a drag started, new settings, the next
		// minute): drop this picture and start again with the new values.
		if (again) {
			job = null;
			finished();
			return;
		}
		try {
			var started = new Date().getTime();
			var rowsPerSlice = Math.max(1, Math.floor(speed * SLICE_MS / job.W));
			renderPicture(job, rowsPerSlice);
			var took = new Date().getTime() - started;
			timing.calc += took;
			if (took < 1) took = 1;
			speed = (speed * 3 + rowsPerSlice * job.W / took) / 4;
		}
		catch (e) {
			job = null;
			fail("Earth Phase: problem while calculating:<br/>" + (e.message || e));
			return;
		}
		if (job.done) {
			var pic = job;
			job = null;
			showPicture(pic, !!pic.o.transparent);
		}
		else
			jobTimer = setTimeout(continueJob, SLICE_GAP_MS);
	}

	// Makes a new picture of the globe and shows it.
	function draw() {
		if (box === null || size < 8 || failed)
			return;
		if (busy) { again = true; return; }

		var map = getTexture(mapName());
		var lights = state.lights ? getTexture("lights") : null;
		var clouds = state.clouds ? getTexture("clouds") : null;

		// Wait until every picture that is needed has arrived; each one calls
		// draw() again when it loads.
		if (map === null || (state.lights && lights === null) || (state.clouds && clouds === null))
			return;

		busy = true;
		var moving = (drag.on && !dragStill) || snapTimer !== null;
		var first = (frameNo === 0);
		var seeThrough = state.transparent;
		var options = {
			viewLat: shown.active ? shown.lat : state.viewLat,
			viewLon: shown.active ? shown.lon : state.viewLon,
			sunLat: state.sunLat,
			sunLon: state.sunLon,
			ambient: state.ambient,
			background: state.background,
			transparent: seeThrough,
			smooth: !first,
			map: map,
			lights: lights,
			clouds: clouds
		};
		var s = size;

		if (moving || first) {
			// Quick picture in one go: the largest size that fits the time allowed
			try {
				s = Math.floor(Math.sqrt(speed * (moving ? DRAG_BUDGET_MS : FIRST_BUDGET_MS)));
				// A slightly-too-small picture stretched up looks rough, so when
				// nearly the full size is affordable, the full size is drawn.
				if (s > size || (moving && s >= size * DRAG_FULL_FROM)) s = size;
				if (s < MIN_DRAW_SIZE) s = MIN_DRAW_SIZE;
				var W = seeThrough ? Math.ceil(s / 3) * 3 : Math.ceil(s / 4) * 4;
				var started = new Date().getTime();
				var pic = newPicture(s, W, options);
				renderPicture(pic, W);
				var took = new Date().getTime() - started;
				timing.calc = took;
				timing.quick = true;
				if (took < 1) took = 1;
				speed = (speed + W * W / took) / 2;
				// After the quick first picture, make the full one
				if (first && s < size)
					again = true;
			}
			catch (e) {
				fail("Earth Phase: problem while calculating:<br/>" + (e.message || e));
				return;
			}
			showPicture(pic, seeThrough);
			return;
		}

		// Normal picture: full size, calculated in slices
		timing.calc = 0;
		timing.quick = false;
		job = newPicture(s, seeThrough ? Math.ceil(s / 3) * 3 : Math.ceil(s / 4) * 4, options);
		jobTimer = setTimeout(continueJob, 1);
	}

	// ------------------------------------------------------ drag to turn

	function onMouseDown() {
		var e = window.event;
		if (e.button !== 1 && e.button !== 0)
			return true;
		if (snapTimer !== null) { clearInterval(snapTimer); snapTimer = null; }
		if (holdTimer !== null) { clearTimeout(holdTimer); holdTimer = null; }
		dragStill = false;
		drag.on = true;
		drag.startX = e.clientX;
		drag.startY = e.clientY;
		drag.startLat = shown.active ? shown.lat : state.viewLat;
		drag.startLon = shown.active ? shown.lon : state.viewLon;
		shown.lat = drag.startLat;
		shown.lon = drag.startLon;
		shown.active = true;
		if (box.setCapture) box.setCapture();
		e.returnValue = false;
		return false;
	}

	function onMouseMove() {
		if (!drag.on)
			return true;
		var e = window.event;
		var R = size * GLOBE_FILL / 2;
		var degreesPerPixel = (180 / PI) / R;
		var lat = drag.startLat + (e.clientY - drag.startY) * degreesPerPixel;
		if (lat > 89) lat = 89;
		if (lat < -89) lat = -89;
		shown.lat = lat;
		shown.lon = drag.startLon - (e.clientX - drag.startX) * degreesPerPixel;
		dragStill = false;
		if (stillTimer !== null) clearTimeout(stillTimer);
		stillTimer = setTimeout(function () {
			stillTimer = null;
			if (drag.on) { dragStill = true; draw(); }
		}, DRAG_STILL_MS);
		draw();
		e.returnValue = false;
		return false;
	}

	function onMouseUp() {
		if (!drag.on)
			return true;
		drag.on = false;
		dragStill = false;
		if (stillTimer !== null) { clearTimeout(stillTimer); stillTimer = null; }
		if (box.releaseCapture) box.releaseCapture();
		draw();      // a sharp picture of where the globe was left
		holdTimer = setTimeout(function () { holdTimer = null; swingBack(); }, SNAP_BACK_DELAY_MS);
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
		}, 40);
	}

	// ------------------------------------------------------------ public

	return {
		//   boxElement     element that holds the two pictures
		//   image0, image1 the two <img> elements inside it
		//   frameFolder    folder the picture files are written to
		//   errorCallback  called with a text when something goes wrong
		init: function (boxElement, image0, image1, frameFolder, errorCallback) {
			onError = errorCallback || null;
			box = boxElement;
			imgs = [image0, image1];
			folder = ("" + frameFolder).replace(/[\\\/]+$/, "");
			deleteOldFrames();

			box.onmousedown = onMouseDown;
			box.ondragstart = function () { return false; };
			box.onselectstart = function () { return false; };
			box.onclick = function () { return false; };
			document.onmousemove = onMouseMove;
			document.onmouseup = onMouseUp;
			return true;
		},

		// Pixel size of the (square) drawing
		setSize: function (pixels) {
			pixels = Math.round(pixels);
			if (pixels === size || box === null)
				return;
			size = pixels;
			box.style.width = size + "px";
			box.style.height = size + "px";
			draw();
		},

		// Colour around the globe: "RRGGBB" or "#RRGGBB", or "" for see-through
		setBackground: function (hex) {
			hex = ("" + hex).replace("#", "");
			state.transparent = (hex === "");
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

		// Kept so the gadget code needs no change; drawing quality is automatic.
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

		// Called by textures/config.js: colour of the night side (see nightTint)
		setNightTint: function (r, g, b) {
			nightTint = [r, g, b];
		},

		// Optional readout of drawing times: callback gets a short text after
		// every picture.
		setTimings: function (callback) {
			onTimings = callback;
		},

		// Called by textures/config.js: are there map0mNN_2048.js files for large globes?
		setLargeMaps: function (flag) {
			largeMaps = !!flag;
		},

		// Called by textures/config.js: is there a lights_2048.js for large globes?
		setLargeLights: function (flag) {
			largeLights = !!flag;
		},

		// Called by textures/config.js: does the default map have monthly pictures?
		setMonthly: function (flag) {
			monthly = !!flag;
		},

		// Month (1..12) of the date being shown; picks the monthly picture.
		setMonth: function (m) {
			m = parseInt(m, 10);
			if (isNaN(m) || m < 1 || m > 12 || m === month)
				return;
			month = m;
			dropOtherMonths();
		},

		redraw: draw,
		registerTexture: registerTexture,

		// For testing outside the gadget
		_newPicture: newPicture,
		_renderPicture: renderPicture
	};
})();

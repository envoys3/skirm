/* Original 8-bit pixel art, rasterized in code. No external images. */
(function (root) {
  const C = root.SKIRM.CONFIG;

  const SCENE = {
    K: "#140e08",
    S: "#c8a24a",
    D: "#8c7030",
    L: "#e6cc7a",
    M: "#6a4018",
    R: "#7a7870",
    N: "#3a3834",
    U: "#b04a28",
  };

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  }

  function raster(rows, pal) {
    const h = rows.length;
    const w = rows[0].length;
    const { c, ctx } = makeCanvas(w, h);
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      if (rows[y].length !== w) throw new Error("sprite row width");
      for (let x = 0; x < w; x++) {
        const ch = rows[y][x];
        const i = (y * w + x) * 4;
        if (ch === "." || !pal[ch]) {
          img.data[i + 3] = 0;
        } else {
          const rgb = hexToRgb(pal[ch]);
          img.data[i] = rgb[0];
          img.data[i + 1] = rgb[1];
          img.data[i + 2] = rgb[2];
          img.data[i + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  function flipY(src) {
    const { c, ctx } = makeCanvas(src.width, src.height);
    ctx.translate(0, src.height);
    ctx.scale(1, -1);
    ctx.drawImage(src, 0, 0);
    return c;
  }

  const INFANTRY = [
    "................",
    ".....KKKKKK.....",
    "....KAAAAAAK....",
    "....KALLLLAK....",
    "....KAAAAAAK....",
    ".....KAAAAK.....",
    "...KKAAAAAAKK...",
    "..KAAAAAAAAAAK..",
    "..KAAKAAAAKAAK..",
    "...KKAAAAAAKK...",
    ".....KA..AK.....",
    ".....KA..AK.....",
    "....KKA..AKK....",
    "................",
    "................",
    "................",
  ];

  const INFANTRY_B = [
    "................",
    ".....KKKKKK.....",
    "....KAAAAAAK....",
    "....KALLLLAK....",
    "....KAAAAAAK....",
    ".....KAAAAK.....",
    "...KKAAAAAAKK...",
    "..KAAAAAAAAAAK..",
    "..KAAKAAAAKAAK..",
    "...KKAAAAAAKK...",
    "....KA....AK....",
    "....KA....AK....",
    "...KKA....AKK...",
    "................",
    "................",
    "................",
  ];

  const TANK = [
    "................",
    ".KKKKKKKKKKKKKK.",
    "KNNNNNNNNNNNNNNK",
    "KNAAAAAAAAAAAANK",
    "KNAABBBBBBBBAANK",
    "KNAAAALLLLAAAANK",
    "KNAABBBBBBBBAANK",
    "KNAAAAAAAAAAAANK",
    "KNNNNNNNNNNNNNNK",
    ".KKKKKKKKKKKKKK.",
    "..KN........NK..",
    "..KK........KK..",
    "................",
    "................",
    "................",
    "................",
  ];

  const TANK_B = [
    "................",
    ".KKKKKKKKKKKKKK.",
    "KNNNNNNNNNNNNNNK",
    "KNAAAAAAAAAAAANK",
    "KNAABBBBBBBBAANK",
    "KNAAAALLLLAAAANK",
    "KNAABBBBBBBBAANK",
    "KNAAAAAAAAAAAANK",
    "KNNNNNNNNNNNNNNK",
    ".KKKKKKKKKKKKKK.",
    ".KN..........NK.",
    ".KK..........KK.",
    "................",
    "................",
    "................",
    "................",
  ];

  const GUN = [
    ".......KK.......",
    ".......KA.......",
    ".......KA.......",
    ".......KA.......",
    ".......KA.......",
    ".......KA.......",
    ".......KA.......",
    "......KAAK......",
    ".....KAAAAK.....",
    "....KAAAAAAK....",
    "...KKAAAAAAKK...",
    "..KNNKAAAAKNNK..",
    ".KNNNNKAAKNNNNK.",
    ".KNNNNK..KNNNNK.",
    "..KKKK....KKKK..",
    "................",
  ];

  const GUN_B = [
    ".......KK.......",
    ".......KA.......",
    ".......KA.......",
    ".......KA.......",
    ".......KA.......",
    ".......KA.......",
    ".......KA.......",
    "......KAAK......",
    ".....KAAAAK.....",
    "....KAAAAAAK....",
    "...KKAAAAAAKK...",
    "..KNNKAAAAKNNK..",
    ".KNNNNKAAKNNNNK.",
    ".KNNNNK..KNNNNK.",
    ".KKKK......KKKK.",
    "................",
  ];

  const BUNKER = [
    "................................",
    ".............KKKKKK.............",
    ".............KAAAAK.............",
    ".............KALLAK.............",
    ".............KAAAAK.............",
    ".............KKKKKK.............",
    ".........KKKKKKKKKKKKKK.........",
    "........KAAAAAAAAAAAAAAK........",
    ".......KAAAAAAAAAAAAAAAAK.......",
    ".......KAKKAAAAAAAAAAKKAK.......",
    ".......KAKKKAAAAAAAAKKKAK.......",
    ".......KAKKAAAAAAAAAAKKAK.......",
    ".......KAAAAAAAAAAAAAAAAK.......",
    ".......KAAAABBAAAAABBAAAK.......",
    ".......KAAAABAAAAAABAAAAK.......",
    ".......KAAAABAAAAAABAAAAK.......",
    ".......KAAAABBAAAAABBAAAK.......",
    ".......KAAAAAAAAAAAAAAAAK.......",
    ".......KAAAAAAAAAAAAAAAAK.......",
    ".......KAAAAAAAKKAAAAAAAK.......",
    ".......KAAAAAAAKKAAAAAAAK.......",
    ".......KAAAAAAAKKAAAAAAAK.......",
    ".......KAAAAAAAKKAAAAAAAK.......",
    ".......KAAAAAAAAAAAAAAAAK.......",
    "........KAAAAAAAAAAAAAAK........",
    ".........KKKKKKKKKKKKKK.........",
    "..........KNNNNNNNNNNK..........",
    "...........KKKKKKKKKK...........",
    "................................",
    "................................",
    "................................",
    "................................",
  ];

  const BUNKER_CRACK = [
    "................................",
    ".............KKKKKK.............",
    ".............KAAAAK.............",
    ".............KALLAK.............",
    ".............KAAAAK.............",
    ".............KKKKKK.............",
    ".........KKKKKKKKKKKKKK.........",
    "........KAAAAAAAAAAAAAAK........",
    ".......KAAAAAAKAAAAAAAAAK.......",
    ".......KAKKAAAKAAAAAAKKAK.......",
    ".......KAKKKAAKAAAAAKKKAK.......",
    ".......KAKKAAAKAAAAAAKKAK.......",
    ".......KAAAAAAAKAAAAAAAAK.......",
    ".......KAAAABBAAKAAABBAAK.......",
    ".......KAAAABAAAAKAABAAAK.......",
    ".......KAAAABAAAAAKABAAAK.......",
    ".......KAAAABBAAAAKBBAAAK.......",
    ".......KAAAAAAAAAAAKAAAAK.......",
    ".......KAAAAAAAAAAAAKAAAK.......",
    ".......KAAAAAAAKKAAAAKAAK.......",
    ".......KAAAAAAAKKAAAAAAAK.......",
    ".......KAAAAAAAKKAAAAAAAK.......",
    ".......KAAAAAAAKKAAAAAAAK.......",
    ".......KAAAAAAAAAAAAAAAAK.......",
    "........KAAAAAAAAAAAAAAK........",
    ".........KKKKKKKKKKKKKK.........",
    "..........KNNNNNNNNNNK..........",
    "...........KKKKKKKKKK...........",
    "................................",
    "................................",
    "................................",
    "................................",
  ];

  function tileSand(v) {
    const rows = [];
    for (let y = 0; y < 16; y++) {
      let r = "";
      for (let x = 0; x < 16; x++) {
        const n = (x * 3 + y * 5 + v * 7) % 11;
        r += n === 0 ? "D" : n === 4 ? "L" : "S";
      }
      rows.push(r);
    }
    return rows;
  }

  function tileMud(v) {
    const rows = [];
    for (let y = 0; y < 16; y++) {
      let r = "";
      for (let x = 0; x < 16; x++) {
        const n = (x * 7 + y * 3 + v * 5) % 9;
        r += n < 2 ? "N" : n === 3 ? "D" : "M";
      }
      rows.push(r);
    }
    return rows;
  }

  function tileRock(v) {
    const rows = [
      "NNNNNNNNNNNNNNNN",
      "NRRRRRRRRRRRRRRN",
      "NRRRRKKRRRRRRRRN",
      "NRRRKRRRKRRRRRRN",
      "NRRRRRRRRRRKRRRN",
      "NRRKRRRRRRRRRRRN",
      "NRRRRRRRKRRRRRRN",
      "NRRRRRRRRRRRKRRN",
      "NRRKRRRRRRRRRRRN",
      "NRRRRRRKRRRRRRRN",
      "NRRRRRRRRRRRRRRN",
      "NRRRKRRRRRRKRRRN",
      "NRRRRRRRRRRRRRRN",
      "NRRRRRRRRRRRRRRN",
      "NRRRRRRRRRRRRRRN",
      "NNNNNNNNNNNNNNNN",
    ];
    if (v % 2 === 0) return rows;
    return rows.map((row, i) => (i === 0 || i === 15 ? row : row.split("").reverse().join("")));
  }

  function tileHigh(v, cliffS, cliffE) {
    const rows = [];
    for (let y = 0; y < 16; y++) {
      let r = "";
      for (let x = 0; x < 16; x++) {
        let ch = (x + y + v) % 7 === 0 ? "S" : "L";
        if (y === 0 || x === 0) ch = "S";
        if (cliffS && y >= 13) ch = y === 15 ? "N" : "D";
        if (cliffE && x >= 13) ch = x === 15 ? "N" : "D";
        r += ch;
      }
      rows.push(r);
    }
    return rows;
  }

  function tileWreck(v) {
    const a = [
      "SSSSSSSSSSSSSSSS",
      "SSNNNNNNSSSSSSSS",
      "SSNUUUNNSSSSSSSS",
      "SSNNNNNNNSSSSSSS",
      "SSSNNNNNNSSSSSSS",
      "SSSSSSSSSSSSSSSS",
      "SSSSSSNNNNNNSSSS",
      "SSSSSSNUUUNNSSSS",
      "SSSSSSNNNNNNSSSS",
      "SSSSSSSSSSSSSSSS",
      "SSSSNNNNSSSSSSSS",
      "SSSSNUUNSSSSDDSS",
      "SSSSNNNNSSSSSSSS",
      "SSSSSSSSSSSSSSSS",
      "SSDSSSSSSSSSSSSS",
      "SSSSSSSSSSSSSSSS",
    ];
    if (v % 2 === 0) return a;
    return a.map((row) => row.split("").reverse().join(""));
  }

  function buildAtlas(playerColor, playerDark, enemyColor, enemyDark) {
    const palP = Object.assign({}, SCENE, { A: playerColor, B: playerDark });
    const palE = Object.assign({}, SCENE, { A: enemyColor, B: enemyDark });
    const scenePal = SCENE;

    const units = {
      player: {
        infantry: [raster(INFANTRY, palP), raster(INFANTRY_B, palP)],
        tank: [raster(TANK, palP), raster(TANK_B, palP)],
        gun: [raster(GUN, palP), raster(GUN_B, palP)],
      },
      enemy: {
        infantry: [flipY(raster(INFANTRY, palE)), flipY(raster(INFANTRY_B, palE))],
        tank: [raster(TANK, palE), raster(TANK_B, palE)],
        gun: [flipY(raster(GUN, palE)), flipY(raster(GUN_B, palE))],
      },
    };

    const bunkers = {
      player: raster(BUNKER, palP),
      enemy: raster(BUNKER, palE),
      playerCrack: raster(BUNKER_CRACK, palP),
      enemyCrack: raster(BUNKER_CRACK, palE),
    };

    const tiles = { sand: [], mud: [], rock: [], high: [], wreck: [] };
    for (let v = 0; v < 4; v++) {
      tiles.sand.push(raster(tileSand(v), scenePal));
      tiles.mud.push(raster(tileMud(v), scenePal));
      tiles.rock.push(raster(tileRock(v), scenePal));
      tiles.wreck.push(raster(tileWreck(v), scenePal));
      tiles.high.push({
        plain: raster(tileHigh(v, false, false), scenePal),
        s: raster(tileHigh(v, true, false), scenePal),
        e: raster(tileHigh(v, false, true), scenePal),
        se: raster(tileHigh(v, true, true), scenePal),
      });
    }

    return { units, bunkers, tiles, scene: SCENE };
  }

  const FONT = {
    A: ["010", "101", "111", "101", "101"],
    B: ["110", "101", "110", "101", "110"],
    C: ["011", "100", "100", "100", "011"],
    D: ["110", "101", "101", "101", "110"],
    E: ["111", "100", "110", "100", "111"],
    F: ["111", "100", "110", "100", "100"],
    G: ["011", "100", "101", "101", "011"],
    H: ["101", "101", "111", "101", "101"],
    I: ["111", "010", "010", "010", "111"],
    J: ["001", "001", "001", "101", "010"],
    K: ["101", "101", "110", "101", "101"],
    L: ["100", "100", "100", "100", "111"],
    M: ["101", "111", "111", "101", "101"],
    N: ["101", "111", "111", "111", "101"],
    O: ["010", "101", "101", "101", "010"],
    P: ["110", "101", "110", "100", "100"],
    Q: ["010", "101", "101", "111", "011"],
    R: ["110", "101", "110", "101", "101"],
    S: ["011", "100", "010", "001", "110"],
    T: ["111", "010", "010", "010", "010"],
    U: ["101", "101", "101", "101", "111"],
    V: ["101", "101", "101", "101", "010"],
    W: ["101", "101", "111", "111", "101"],
    X: ["101", "101", "010", "101", "101"],
    Y: ["101", "101", "010", "010", "010"],
    Z: ["111", "001", "010", "100", "111"],
    0: ["111", "101", "101", "101", "111"],
    1: ["010", "110", "010", "010", "111"],
    2: ["110", "001", "010", "100", "111"],
    3: ["110", "001", "010", "001", "110"],
    4: ["101", "101", "111", "001", "001"],
    5: ["111", "100", "110", "001", "110"],
    6: ["011", "100", "111", "101", "111"],
    7: ["111", "001", "010", "010", "010"],
    8: ["111", "101", "111", "101", "111"],
    9: ["111", "101", "111", "001", "110"],
    ":": ["000", "010", "000", "010", "000"],
    "/": ["001", "001", "010", "100", "100"],
    "+": ["000", "010", "111", "010", "000"],
    "-": ["000", "000", "111", "000", "000"],
    ".": ["000", "000", "000", "000", "010"],
    "!": ["010", "010", "010", "000", "010"],
    " ": ["000", "000", "000", "000", "000"],
  };

  function drawText(ctx, text, x, y, color, scale) {
    scale = scale || 1;
    ctx.fillStyle = color;
    let cx = x;
    const s = String(text).toUpperCase();
    for (let i = 0; i < s.length; i++) {
      const g = FONT[s[i]] || FONT[" "];
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 3; col++) {
          if (g[row][col] === "1") ctx.fillRect(cx + col * scale, y + row * scale, scale, scale);
        }
      }
      cx += 4 * scale;
    }
    return cx;
  }

  function textWidth(text, scale) {
    return String(text).length * 4 * (scale || 1);
  }

  root.SKIRM.Sprites = { buildAtlas, drawText, textWidth, SCENE, FONT };
})(typeof globalThis !== "undefined" ? globalThis : this);

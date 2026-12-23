// The little brown maya, the rice bird of the terraces, and a white one that a tint turns into gull, dove or crow.
export const MAYA = { ink: 'rgba(52, 30, 20, 0.78)', back: '#7d4a2a', belly: '#f7e8ca', head: '#5e321b', wing: '#63391d', beak: '#8d8378' };
export const WHITE = { ink: 'rgba(74, 70, 84, 0.7)', back: '#dfe1e6', belly: '#ffffff', head: '#f6f6f6', wing: '#b9bfca', beak: '#d99a3c' };

/** A bird facing right, in thin ink and a light wash. `wing`: 0 folded, 1 raised, below 0 lowered. */
export function drawBird(ctx, wing, { ink, back, belly, head, wing: feathers, beak }) {
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = ink;
  const shape = (color, draw) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    draw();
    ctx.fill();
    ctx.stroke();
  };
  const drawWing = (rootX, tipX) => {
    ctx.moveTo(rootX + 9, 69);
    ctx.bezierCurveTo(rootX + 6, 69 - wing * 26, tipX + 16, 66 - wing * 46, tipX, 66 - wing * 56);
    ctx.bezierCurveTo(tipX + 2, 66 - wing * 34, rootX - 16, 72 - wing * 6, rootX - 13, 75);
  };
  if (wing !== 0) shape(feathers, () => drawWing(66, 46));
  shape(feathers, () => {
    ctx.moveTo(44, 72);
    ctx.lineTo(15, 77);
    ctx.lineTo(17, 82);
    ctx.lineTo(46, 81);
  });
  // One line around breast, back and head, so that the bird is a single soft shape.
  const wash = ctx.createLinearGradient(0, 60, 0, 90);
  wash.addColorStop(0.15, back);
  wash.addColorStop(0.75, belly);
  shape(wash, () => {
    ctx.moveTo(38, 74);
    ctx.bezierCurveTo(52, 62, 68, 64, 78, 57);
    ctx.bezierCurveTo(83, 47, 98, 49, 99, 60);
    ctx.bezierCurveTo(99, 72, 88, 90, 66, 89);
    ctx.bezierCurveTo(52, 88, 44, 82, 38, 74);
  });
  ctx.fillStyle = head;
  ctx.beginPath();
  ctx.ellipse(89, 58.6, 8.6, 7.6, 0.2, 0, 7);
  ctx.fill();
  shape(beak, () => {
    ctx.moveTo(98, 57);
    ctx.lineTo(107, 61);
    ctx.lineTo(98, 63.5);
  });
  ctx.fillStyle = '#1a120e';
  ctx.beginPath();
  ctx.arc(92, 57, 1.7, 0, 7);
  ctx.fill();
  if (wing !== 0) return shape(feathers, () => drawWing(70, 62));
  shape(feathers, () => {
    ctx.moveTo(74, 68);
    ctx.bezierCurveTo(62, 64, 46, 72, 30, 78);
    ctx.bezierCurveTo(46, 84, 66, 84, 74, 68);
  });
  ctx.beginPath();
  for (const x of [62, 70]) {
    ctx.moveTo(x, 89);
    ctx.lineTo(x - 1, 100);
    ctx.lineTo(x + 4, 101);
  }
  return ctx.stroke();
}

/** A great eagle seen from below, soaring: pale breast, barred feathers, fingered wing tips, in ink and wash. */
export function drawEagle(ctx) {
  const ink = 'rgba(58, 36, 26, 0.72)';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const outline = (draw, fill, width = 1.3) => {
    ctx.beginPath();
    draw();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = width;
    ctx.strokeStyle = ink;
    ctx.stroke();
  };

  // The tail: a fan of five feathers with a dark band.
  const tail = ctx.createLinearGradient(0, 74, 0, 100);
  tail.addColorStop(0, '#c9a57c');
  tail.addColorStop(0.62, '#a57a52');
  tail.addColorStop(0.7, '#6d4a33');
  tail.addColorStop(0.86, '#6d4a33');
  tail.addColorStop(0.92, '#d9bd96');
  for (const lean of [-2, 2, -1, 1, 0]) {
    outline(() => {
      ctx.moveTo(62 + lean, 72);
      ctx.quadraticCurveTo(60 + lean * 4.2, 88, 61.5 + lean * 5, 98 - Math.abs(lean) * 1.6);
      ctx.quadraticCurveTo(64 + lean * 5, 100.5 - Math.abs(lean) * 1.6, 66.5 + lean * 5, 98 - Math.abs(lean) * 1.6);
      ctx.quadraticCurveTo(68 + lean * 4.2, 88, 66 + lean, 72);
    }, tail, 0.9);
  }

  for (const side of [-1, 1]) {
    const at = (x) => 64 + side * x;
    // Long feathers first, the outermost spread like fingers.
    for (let i = 0; i < 11; i++) {
      const root = 14 + i * 3.2;
      const isFinger = i > 6;
      const reach = isFinger ? 15 + (i - 6) * 0.4 : 19 - Math.abs(i - 3) * 0.6;
      const lean = isFinger ? 0.2 + (i - 6) * 0.24 : 0.12;
      const [rx, ry] = [root, 50 - Math.sin((i / 10) * 2.4) * 5];
      const [tx, ty] = [rx + Math.sin(lean) * reach, ry + Math.cos(lean) * reach];
      const feather = ctx.createLinearGradient(at(rx), ry, at(tx), ty);
      feather.addColorStop(0, '#b98c62');
      feather.addColorStop(0.55, '#8a6040');
      feather.addColorStop(1, isFinger ? '#3d281d' : '#5d3f2c');
      const [nx, ny] = [Math.cos(lean) * 2.5, -Math.sin(lean) * 2.5];
      outline(() => {
        ctx.moveTo(at(rx - nx), ry - ny);
        ctx.lineTo(at(tx - nx * 0.6), ty - ny * 0.6 - 2);
        ctx.quadraticCurveTo(at(tx), ty + 1.4, at(tx + nx * 0.4), ty + ny * 0.4 - 2.6);
        ctx.lineTo(at(rx + nx), ry + ny);
      }, feather, 0.8);
    }
    // The arm of the wing with its small feathers, lit from above.
    const arm = ctx.createLinearGradient(0, 36, 0, 60);
    arm.addColorStop(0, '#6f4a32');
    arm.addColorStop(0.45, '#a87a52');
    arm.addColorStop(1, '#d6b48a');
    outline(() => {
      ctx.moveTo(at(3), 55);
      ctx.bezierCurveTo(at(12), 42, at(22), 37, at(33), 40);
      ctx.bezierCurveTo(at(44), 42, at(52), 46, at(56), 52);
      ctx.bezierCurveTo(at(46), 51, at(38), 54, at(30), 57);
      ctx.bezierCurveTo(at(20), 60, at(10), 63, at(4), 67);
    }, arm);
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(70, 44, 30, 0.5)';
    for (let i = 0; i < 9; i++) {
      const x = 11 + i * 4.4;
      ctx.beginPath();
      ctx.arc(at(x), 51 - Math.sin((i / 8) * 2.6) * 4, 2.1, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  }

  // Breast and head: cream, with short streaks, and the shaggy crest of a Haribon.
  const breast = ctx.createLinearGradient(56, 0, 73, 0);
  breast.addColorStop(0, '#e6d3b2');
  breast.addColorStop(0.45, '#fbf1da');
  breast.addColorStop(1, '#cdb38d');
  outline(() => {
    ctx.moveTo(64, 46);
    ctx.bezierCurveTo(74, 50, 74, 70, 64, 82);
    ctx.bezierCurveTo(54, 70, 54, 50, 64, 46);
  }, breast);
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = 'rgba(122, 82, 54, 0.6)';
  for (const [x, y] of [[61, 58], [66, 60], [63, 64], [67, 67], [61, 69], [64, 73]]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.3, y + 3);
    ctx.stroke();
  }
  outline(() => {
    ctx.moveTo(57, 50);
    ctx.lineTo(55.5, 45);
    ctx.lineTo(59, 45.5);
    ctx.quadraticCurveTo(60, 38.5, 64, 38);
    ctx.quadraticCurveTo(68, 38.5, 69, 45.5);
    ctx.lineTo(72.5, 45);
    ctx.lineTo(71, 50);
    ctx.quadraticCurveTo(64, 55, 57, 50);
  }, '#e3c597');
  outline(() => {
    ctx.moveTo(62, 40);
    ctx.quadraticCurveTo(64, 32.5, 66, 40);
  }, '#6f7480', 1);
}

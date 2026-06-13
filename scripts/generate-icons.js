const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buffer) {
  let crc = 0xFFFFFFFF;
  const table = new Uint32Array(256);
  
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  
  for (let i = 0; i < buffer.length; i++) {
    crc = table[(crc ^ buffer[i]) & 0xFF] ^ (crc >>> 8);
  }
  
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function createChunk(type, data) {
  const lengthBuf = Buffer.alloc(4);
  lengthBuf.writeUInt32BE(data.length, 0);
  
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  
  return Buffer.concat([lengthBuf, typeBuf, data, crcBuf]);
}

function createPNG(width, height, drawPixel) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 6;
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;
  const ihdr = createChunk('IHDR', ihdrData);
  
  const rawData = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    rawData[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const pixel = drawPixel(x, y, width, height);
      const pxStart = rowStart + 1 + x * 4;
      rawData[pxStart] = pixel[0];
      rawData[pxStart + 1] = pixel[1];
      rawData[pxStart + 2] = pixel[2];
      rawData[pxStart + 3] = pixel[3];
    }
  }
  
  const compressed = zlib.deflateSync(rawData);
  const idat = createChunk('IDAT', compressed);
  
  const iend = createChunk('IEND', Buffer.alloc(0));
  
  return Buffer.concat([signature, ihdr, idat, iend]);
}

function drawIcon(x, y, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2;
  const cornerR = w * 0.2;
  
  const nx = x < cornerR ? cornerR : (x > w - cornerR ? w - cornerR : x);
  const ny = y < cornerR ? cornerR : (y > h - cornerR ? h - cornerR : y);
  const cornerDist = Math.sqrt((x - nx) ** 2 + (y - ny) ** 2);
  
  if (cornerDist > cornerR) {
    return [0, 0, 0, 0];
  }
  
  const t = y / h;
  const startColor = [102, 126, 234];
  const endColor = [118, 75, 162];
  
  const rVal = Math.round(startColor[0] + (endColor[0] - startColor[0]) * t);
  const gVal = Math.round(startColor[1] + (endColor[1] - startColor[1]) * t);
  const bVal = Math.round(startColor[2] + (endColor[2] - startColor[2]) * t);
  
  const faceCx = cx;
  const faceCy = cy - h * 0.05;
  const faceRx = w * 0.28;
  const faceRy = h * 0.24;
  
  const dx = (x - faceCx) / faceRx;
  const dy = (y - faceCy) / faceRy;
  const faceDist = Math.sqrt(dx * dx + dy * dy);
  
  if (faceDist < 0.92) {
    const eyeY = faceCy - h * 0.04;
    const eyeRx = faceCx + w * 0.09;
    const eyeLx = faceCx - w * 0.09;
    const eyeR = Math.min(w, h) * 0.045;
    
    const distR = Math.sqrt((x - eyeRx) ** 2 + (y - eyeY) ** 2);
    const distL = Math.sqrt((x - eyeLx) ** 2 + (y - eyeY) ** 2);
    
    if (distR < eyeR || distL < eyeR) {
      return [80, 100, 200, 255];
    }
    
    const mouthY = faceCy + h * 0.06;
    const mouthW = w * 0.12;
    const mouthH = h * 0.04;
    
    if (y > mouthY && y < mouthY + mouthH && 
        x > faceCx - mouthW / 2 && x < faceCx + mouthW / 2) {
      const relY = (y - mouthY) / mouthH;
      const expectedX = faceCx + (Math.cos(relY * Math.PI) - 0.5) * mouthW * 0.5;
      if (Math.abs(x - faceCx) < mouthW * 0.4 * (1 - Math.abs(relY - 0.5) * 2)) {
        if (y < mouthY + mouthH * 0.5) {
          return [80, 100, 200, 255];
        }
      }
    }
    
    return [255, 255, 255, 255];
  }
  
  if (faceDist < 1.0) {
    const alpha = 1 - (faceDist - 0.92) / 0.08;
    return [
      Math.round(255 * alpha + rVal * (1 - alpha)),
      Math.round(255 * alpha + gVal * (1 - alpha)),
      Math.round(255 * alpha + bVal * (1 - alpha)),
      255
    ];
  }
  
  return [rVal, gVal, bVal, 255];
}

const sizes = [16, 48, 128];
const iconsDir = path.join(__dirname, '..', 'icons');

if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

sizes.forEach(size => {
  const png = createPNG(size, size, drawIcon);
  fs.writeFileSync(path.join(iconsDir, `icon${size}.png`), png);
  console.log(`Generated icon${size}.png (${size}x${size})`);
});

console.log('All icons generated successfully!');

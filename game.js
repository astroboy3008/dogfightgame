'use strict';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = canvas.width = 800;
let H = canvas.height = 600;

let keys = {};
window.addEventListener('keydown', e => { keys[e.code] = true; if (e.code==='Space') e.preventDefault(); });
window.addEventListener('keyup', e => keys[e.code] = false );

// Assets (SVG file paths)
const ASSETS = {
  player: 'assets/player.svg',
  enemy: 'assets/enemy.svg',
  bullet: 'assets/bullet.svg',
  explosion: 'assets/explosion.svg'
};

const images = {};

// Game state
let player = { x: 100, y: H/2, w: 48, h: 48, speed: 6, cooldown: 0, lives: 3, health: 100 };
let bullets = [];
let enemies = [];
let explosions = [];
let score = 0;
let spawnTimer = 0;
let gameOver = false;
let lastTime = performance.now();

function loadImages(cb) {
  let keys = Object.keys(ASSETS);
  let loaded = 0;
  keys.forEach(k => {
    const img = new Image();
    img.src = ASSETS[k];
    img.onload = () => { images[k]=img; loaded++; if (loaded===keys.length) cb(); };
    img.onerror = () => { console.warn('Asset load error', ASSETS[k]); images[k]=img; loaded++; if (loaded===keys.length) cb(); };
  });
}

function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }

function spawnEnemy() {
  const size = Math.random()*0.5 + 0.8; // scale 0.8 - 1.3
  const y = Math.random()*(H-120)+60;
  enemies.push({ x: W+80, y: y, w: 48*size, h: 48*size, speed: 1.8 + Math.random()*2.2, health: 30 + Math.floor(Math.random()*40), scale: size });
}

function update(dt) {
  if (gameOver) return;
  // Player movement
  if (keys['ArrowUp'] || keys['KeyW']) player.y -= player.speed;
  if (keys['ArrowDown'] || keys['KeyS']) player.y += player.speed;
  if (keys['ArrowLeft'] || keys['KeyA']) player.x -= player.speed;
  if (keys['ArrowRight'] || keys['KeyD']) player.x += player.speed;
  player.x = clamp(player.x, 20, W-120);
  player.y = clamp(player.y, 20, H-20);

  // Shooting
  player.cooldown -= dt;
  if ((keys['Space'] || keys['KeyK']) && player.cooldown <= 0) {
    bullets.push({ x: player.x + 34, y: player.y + player.h/2 - 4, vx: 10, vy: 0, w: 16, h: 6 });
    player.cooldown = 200; // ms
  }

  // Update bullets
  for (let i = bullets.length-1; i>=0; --i) {
    const b = bullets[i];
    b.x += b.vx;
    b.y += b.vy;
    if (b.x > W + 50) bullets.splice(i,1);
  }

  // Spawn enemies
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnEnemy();
    spawnTimer = 700 - Math.min(400, Math.floor(score/10)); // faster spawn as score rises
    if (spawnTimer < 220) spawnTimer = 220;
  }

  // Update enemies
  for (let i = enemies.length-1; i>=0; --i) {
    const e = enemies[i];
    // move toward player y a bit, and left
    const dy = (player.y - e.y) * 0.02;
    e.y += dy;
    e.x -= e.speed;
    // collision with left edge (player base) - player loses a life
    if (e.x < -80) {
      enemies.splice(i,1);
      player.lives -= 1;
      if (player.lives <= 0) gameOver = true;
    }
  }

  // Bullet vs enemy collisions
  for (let i = enemies.length-1; i>=0; --i) {
    const e = enemies[i];
    for (let j = bullets.length-1; j>=0; --j) {
      const b = bullets[j];
      if (b.x < e.x + e.w && b.x + b.w > e.x && b.y < e.y + e.h && b.y + b.h > e.y) {
        // hit
        e.health -= 20;
        bullets.splice(j,1);
        if (e.health <= 0) {
          score += 100;
          // explosion
          explosions.push({ x: e.x + e.w/2 - 48, y: e.y + e.h/2 - 48, time: 0 });
          enemies.splice(i,1);
        }
        break;
      }
    }
  }

  // Enemy vs player collision
  for (let i = enemies.length-1; i>=0; --i) {
    const e = enemies[i];
    if (player.x < e.x + e.w && player.x + player.w > e.x && player.y < e.y + e.h && player.y + player.h > e.y) {
      // collide - damage player and remove enemy
      explosions.push({ x: e.x + e.w/2 - 48, y: e.y + e.h/2 - 48, time: 0 });
      enemies.splice(i,1);
      player.lives -= 1;
      if (player.lives <= 0) gameOver = true;
    }
  }

  // Update explosions
  for (let i = explosions.length-1; i>=0; --i) {
    const ex = explosions[i];
    ex.time += dt;
    if (ex.time > 500) explosions.splice(i,1);
  }
}

function draw() {
  // background
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0,0,W,H);
  // stars / stripes
  for (let i=0;i<40;i++) {
    ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + (i%5)*0.02) + ')';
    ctx.fillRect((i*73)%W, (i*47)%H, 2,2);
  }

  // draw player
  if (images.player) ctx.drawImage(images.player, player.x, player.y, player.w, player.h);
  else {
    ctx.fillStyle='#2B8CF3';
    ctx.fillRect(player.x, player.y, player.w, player.h);
  }

  // draw bullets
  bullets.forEach(b => {
    if (images.bullet) ctx.drawImage(images.bullet, b.x, b.y, b.w, b.h);
    else { ctx.fillStyle='#FFD54F'; ctx.fillRect(b.x,b.y,b.w,b.h); }
  });

  // draw enemies
  enemies.forEach(e => {
    if (images.enemy) ctx.drawImage(images.enemy, e.x, e.y, e.w, e.h);
    else { ctx.fillStyle='#E53935'; ctx.fillRect(e.x,e.y,e.w,e.h); }
  });

  // draw explosions
  explosions.forEach(ex => {
    const t = ex.time/500;
    const alpha = 1 - t;
    ctx.globalAlpha = alpha;
    const size = 96 * (0.6 + t*1.2);
    if (images.explosion) ctx.drawImage(images.explosion, ex.x - (size-96)/2, ex.y - (size-96)/2, size, size);
    else {
      ctx.fillStyle = 'rgba(255,140,0,'+alpha+')';
      ctx.beginPath(); ctx.arc(ex.x+48, ex.y+48, 24 + t*40, 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  });

  // HUD
  ctx.fillStyle = '#fff';
  ctx.font = '18px Arial';
  ctx.fillText('Score: ' + score, 14, 26);
  ctx.fillText('Lives: ' + player.lives, 14, 50);
  if (gameOver) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, H/2 - 60, W, 120);
    ctx.fillStyle = '#fff';
    ctx.font = '48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', W/2, H/2 - 6);
    ctx.font = '20px Arial';
    ctx.fillText('Press R to restart', W/2, H/2 + 28);
    ctx.textAlign = 'start';
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function resetGame() {
  player.x = 100; player.y = H/2; player.lives = 3; score = 0; bullets = []; enemies = []; explosions = []; spawnTimer = 400; gameOver = false;
}

window.addEventListener('keydown', (e)=>{
  if (e.code === 'KeyR' && gameOver) resetGame();
});

// Start
loadImages(()=>{
  // replace image src with data URLs to ensure they load in zipped package
  // But since we referenced assets by relative path, they will load when opened locally.
  spawnTimer = 400;
  lastTime = performance.now();
  requestAnimationFrame(loop);
});

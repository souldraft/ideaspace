// Prints the CSS linear() easing for --ease-spring (#55): a damped spring (damping ratio 0.8, overshoot about 1.5 %,
// settled at the end of the animation), sampled at 40 stops. Usage: node tools/make-spring.mjs
const zeta = 0.8, stops = 40, decay = 7;              // decay: e^-7 ≈ 0.1 % left at t = 1
const w = decay / zeta, wd = w * Math.sqrt(1 - zeta * zeta);
const x = t => 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + (zeta * w / wd) * Math.sin(wd * t));
const pts = []; for (let i = 0; i <= stops; i++) pts.push(i === stops ? 1 : +x(i / stops).toFixed(4));
const over = Math.max(...pts) - 1;
console.log(`linear(${pts.join(', ')})`);
console.error(`overshoot ${(over * 100).toFixed(2)} %`);

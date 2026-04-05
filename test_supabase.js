const https = require('https');

const url = 'https://fxcidwujhqkqbcyxdsvn.supabase.co';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ4Y2lkd3VqaHFrcWJjeXhkc3ZuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQyMjU3OTksImV4cCI6MjA4OTgwMTc5OX0.2LX61FmnjNfM3Ri5T4mpHAXebLPSy4l2tjDH-kGZtnI';
const publishableKey = 'sb_publishable_BgH3xAC8LbIwP0qTiITy2Q_-gAw89rJ';

function testSignUp(label, key, email) {
  return new Promise((resolve) => {
    const body = JSON.stringify({ email, password: 'Test123456!' });
    const urlObj = new URL(`${url}/auth/v1/signup`);
    const options = {
      hostname: urlObj.hostname,
      path: urlObj.pathname,
      method: 'POST',
      headers: {
        'apikey': key,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    };

    console.log(`\n=== ${label} ===`);
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log(`HTTP Status: ${res.statusCode}`);
        try {
          const parsed = JSON.parse(data);
          console.log(JSON.stringify(parsed, null, 2));
          resolve(res.statusCode >= 200 && res.statusCode < 300);
        } catch {
          console.log('Raw response:', data);
          resolve(false);
        }
      });
    });
    req.on('error', (e) => {
      console.log('Request error:', e.message);
      resolve(false);
    });
    req.write(body);
    req.end();
  });
}

async function main() {
  console.log('=== PRUEBA 1: ANON KEY ACTUAL (JWT) ===');
  let anonOk = await testSignUp('Intento 1', anonKey, 'testmoni_a1@mailinator.com');
  if (!anonOk) anonOk = await testSignUp('Intento 2', anonKey, 'testmoni_a2@mailinator.com');
  if (!anonOk) anonOk = await testSignUp('Intento 3', anonKey, 'testmoni_a3@mailinator.com');

  console.log('\n=== PRUEBA 2: PUBLISHABLE KEY NUEVA ===');
  let pubOk = await testSignUp('Intento 1', publishableKey, 'testmoni_p1@mailinator.com');
  if (!pubOk) pubOk = await testSignUp('Intento 2', publishableKey, 'testmoni_p2@mailinator.com');
  if (!pubOk) pubOk = await testSignUp('Intento 3', publishableKey, 'testmoni_p3@mailinator.com');
  if (!pubOk) pubOk = await testSignUp('Intento 4', publishableKey, 'testmoni_p4@mailinator.com');
  if (!pubOk) pubOk = await testSignUp('Intento 5', publishableKey, 'testmoni_p5@mailinator.com');

  console.log('\n====== RESUMEN FINAL ======');
  console.log('ANON KEY (JWT) funciona:', anonOk);
  console.log('PUBLISHABLE KEY funciona:', pubOk);
}

main();

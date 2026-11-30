import assert from 'node:assert/strict';
const base='http://127.0.0.1:5001/demo-hope-app/southamerica-east1/hopeApi/api/v1';
for (const endpoint of ['/health','/openapi.json','/docs','/swagger/swagger-ui-bundle.js']) {
  const response=await fetch(base+endpoint);
  assert.equal(response.status,200,endpoint);
  await response.body?.cancel();
}
console.log('A Cloud Function exportada serviu health, OpenAPI e Swagger no emulador.');

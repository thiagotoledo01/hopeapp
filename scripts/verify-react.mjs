import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {realpathSync} from 'node:fs';

const mobile=createRequire(new URL('../apps/mobile/package.json', import.meta.url));
const web=createRequire(new URL('../apps/admin-web/package.json', import.meta.url));
const expected=realpathSync(mobile.resolve('react'));
assert.equal(realpathSync(web.resolve('react')),expected,'Os workspaces devem compartilhar a versão de React do Expo.');
for(const dependency of ['expo-router','react-native','react-native-web','@tanstack/react-query']){
  const lookup=createRequire(mobile.resolve(dependency+'/package.json'));
  assert.equal(realpathSync(lookup.resolve('react')),expected,`React duplicado em ${dependency}.`);
}
assert.equal(web('react').version,mobile('react-dom').version,'React DOM deve corresponder ao React.');
console.log('React único e compatível nos workspaces.');

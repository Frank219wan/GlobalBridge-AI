import test from 'node:test';
import assert from 'node:assert/strict';
import {originDecision} from '../lib/origin.mjs';

const request=(url,origin,host,site)=>new Request(url,{method:'POST',headers:{
  ...(origin?{Origin:origin}:{}),...(host?{Host:host}:{}),...(site?{'Sec-Fetch-Site':site}:{})
}});

test('localhost and 127 loopback browser origins are accepted on matching ports',()=>{
  assert.equal(originDecision(request('http://localhost:3137/api/products','http://localhost:3137','localhost:3137')),'ALLOWED');
  assert.equal(originDecision(request('http://127.0.0.1:3137/api/products','http://127.0.0.1:3137','127.0.0.1:3137')),'ALLOWED');
  assert.equal(originDecision(request('http://localhost:3137/api/products','http://127.0.0.1:3137','127.0.0.1:3137')),'ALLOWED');
});

test('external origin, spoofed host, malformed host, and cross-site metadata are denied',()=>{
  assert.equal(originDecision(request('http://127.0.0.1:3137/api/products','https://outside.example','127.0.0.1:3137')),'DENIED');
  assert.equal(originDecision(request('http://127.0.0.1:3137/api/products','http://127.0.0.1:3137','outside.example')),'DENIED');
  assert.equal(originDecision(request('http://127.0.0.1:3137/api/products','http://127.0.0.1:3137','bad/host')),'DENIED');
  assert.equal(originDecision(request('http://127.0.0.1:3137/api/products',null,'127.0.0.1:3137','cross-site')),'DENIED');
});

test('configured HTTPS public origin permits a reverse proxy without trusting arbitrary Host',()=>{
  const configured='https://app.example';
  assert.equal(originDecision(request('http://127.0.0.1:3137/api/products',configured,'127.0.0.1:3137'),configured),'ALLOWED');
  assert.equal(originDecision(request('http://127.0.0.1:3137/api/products',configured,'app.example'),configured),'ALLOWED');
  assert.equal(originDecision(request('http://127.0.0.1:3137/api/products',configured,'outside.example'),configured),'DENIED');
  assert.equal(originDecision(request('http://127.0.0.1:3137/api/products',configured,'127.0.0.1:3137'),'https://app.example/path'),'CONFIG_ERROR');
});

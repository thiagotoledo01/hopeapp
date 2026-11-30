import {initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {onRequest} from 'firebase-functions/v2/https';
import {defineSecret} from 'firebase-functions/params';
import {buildApp} from './app';

initializeApp();
const rates=defineSecret('RATE_LIMIT_SECRET');
const meta=defineSecret('META_APP_SECRET');
const verification=defineSecret('META_WEBHOOK_VERIFY_TOKEN');
export const hopeApi=onRequest({
  region:'southamerica-east1',maxInstances:5,timeoutSeconds:30,memory:'256MiB',
  secrets:[rates,meta,verification],
},buildApp(getFirestore()));

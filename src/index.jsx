import React from 'react';
import { render } from 'react-dom';
import { firebaseConfig } from '../public/firebase-config.js';
import { withDeadline } from './adminApi.js';
import { AdminApp } from './AdminApp.jsx';
let pending, appInstance;
function loadFirebase(){
  if(pending)return pending;
  pending=withDeadline(async(signal)=>{
    const [appSdk,authSdk,dataSdk]=await Promise.all([
      import('https://www.gstatic.com/firebasejs/13.0.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/13.0.0/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/13.0.0/firebase-firestore.js'),
    ]);
    if(signal.aborted)throw new Error('Connection timed out.');
    const app=appInstance || (appInstance=appSdk.initializeApp(firebaseConfig)),auth=authSdk.getAuth(app);
    await authSdk.setPersistence(auth,authSdk.browserLocalPersistence);
    return {app,auth,db:dataSdk.getFirestore(app),...dataSdk,
      onAuthStateChanged:authSdk.onAuthStateChanged,
      signInWithCustomToken:authSdk.signInWithCustomToken,signOut:authSdk.signOut};
  }, {timeout: 10000}).catch(()=>{pending=null;throw new Error('Unable to connect to Firebase. Please retry.');});
  return pending;
}
render(<AdminApp loadFirebase={loadFirebase}/>,document.getElementById('root'));

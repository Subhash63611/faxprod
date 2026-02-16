const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Generate RSA key pair
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: {
    type: 'spki',
    format: 'pem'
  },
  privateKeyEncoding: {
    type: 'pkcs8',
    format: 'pem'
  }
});

// Save private key
const privateKeyPath = path.join(__dirname, '..', 'ringcentral_private_key.pem');
fs.writeFileSync(privateKeyPath, privateKey);
console.log('✅ Private key saved to: ringcentral_private_key.pem');
console.log('\n📋 PRIVATE KEY (add this to your .env.local as RINGCENTRAL_PRIVATE_KEY):');
console.log('─'.repeat(80));
console.log(privateKey);
console.log('─'.repeat(80));

// Save public key
const publicKeyPath = path.join(__dirname, '..', 'ringcentral_public_key.pem');
fs.writeFileSync(publicKeyPath, publicKey);
console.log('\n✅ Public key saved to: ringcentral_public_key.pem');
console.log('\n📋 PUBLIC KEY (upload this to RingCentral Developer Portal):');
console.log('─'.repeat(80));
console.log(publicKey);
console.log('─'.repeat(80));

console.log('\n📝 Next steps:');
console.log('1. Copy the PRIVATE KEY above and add it to your .env.local file');
console.log('2. Go to RingCentral Developer Portal > Your App > OAuth Settings');
console.log('3. Upload the PUBLIC KEY (from ringcentral_public_key.pem file)');
console.log('4. Save the changes in the portal');



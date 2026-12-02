// Authentification JWT via les metadata gRPC (meme secret ACCESS_TOKEN que le service Auth).
const jwt = require('jsonwebtoken');
const grpc = require('@grpc/grpc-js');

function authenticate(call) {
  const header = call.metadata.get('authorization')[0];
  const token = header && String(header).split(' ')[1];
  if (!token) throw { code: grpc.status.UNAUTHENTICATED, message: 'Token missing' };
  try {
    const claims = jwt.verify(token, process.env.ACCESS_TOKEN);
    return { email: claims.sub, role: String(claims.role || '').toUpperCase() };
  } catch (e) {
    throw { code: grpc.status.UNAUTHENTICATED, message: 'Invalid token' };
  }
}

module.exports = { authenticate };

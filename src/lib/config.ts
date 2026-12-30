export function validateApiOrigin(rawOrigin:string,production=process.env.NODE_ENV==='production'){
  const value=rawOrigin.trim();
  if(!value)throw new Error('NEXT_PUBLIC_API_URL is required.');
  let base:URL;
  try{base=new URL(value)}catch{throw new Error('NEXT_PUBLIC_API_URL must be a valid URL origin.');}
  if(!['http:','https:'].includes(base.protocol)||base.username||base.password||base.pathname!=='/'||base.search||base.hash)
    throw new Error('NEXT_PUBLIC_API_URL must be an API origin without credentials, path, query or fragment.');
  const local=['localhost','127.0.0.1','[::1]'].includes(base.hostname);
  if(production&&base.protocol!=='https:')throw new Error('NEXT_PUBLIC_API_URL must use HTTPS in production.');
  if(!production&&base.protocol==='http:'&&!local)throw new Error('NEXT_PUBLIC_API_URL must use HTTPS outside localhost development.');
  if(/change_me|your[_-]/i.test(base.hostname))throw new Error('Replace the NEXT_PUBLIC_API_URL placeholder with the deployed API origin.');
  return base.origin;
}
export function normalizeAuthUrl(rawUrl:string,production=process.env.NODE_ENV==='production'){
  const value=rawUrl.trim();
  if(!value)throw new Error('NEXT_PUBLIC_NEON_AUTH_URL is required.');
  let endpoint:URL;
  try{endpoint=new URL(value)}catch{throw new Error('NEXT_PUBLIC_NEON_AUTH_URL must be a valid URL.');}
  if(endpoint.username||endpoint.password||endpoint.hash||endpoint.search)
    throw new Error('NEXT_PUBLIC_NEON_AUTH_URL must not include credentials, query or fragment.');
  const pathname=endpoint.pathname.replace(/\/+$/,'');
  if(!pathname.endsWith('/auth'))
    throw new Error('NEXT_PUBLIC_NEON_AUTH_URL must be the Neon Auth endpoint ending in /auth.');
  const local=['localhost','127.0.0.1','[::1]'].includes(endpoint.hostname);
  if(endpoint.protocol!=='https:'&&!(local&&!production))
    throw new Error('NEXT_PUBLIC_NEON_AUTH_URL must use HTTPS'+(production?'':'; HTTP is allowed only for localhost development.'));
  if(/change_me|your[_-]/i.test(endpoint.hostname))
    throw new Error('Replace the NEXT_PUBLIC_NEON_AUTH_URL placeholder with the deployed Neon Auth endpoint.');
  return endpoint.origin+pathname;
}

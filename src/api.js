let csrf='';
export function setCsrf(value) { csrf=value||''; }
export async function api(path,method='GET',body) {
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),15000);
  try {
    const endpoint=new URL('api.php',document.baseURI);
    endpoint.searchParams.set('route',path);
    const response=await fetch(endpoint,{method,signal:controller.signal,credentials:'same-origin',headers:method==='GET'?{}:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:body===undefined?undefined:JSON.stringify(body)});
    const result=await response.json();
    if(!response.ok){const error=new Error(result.error||'Die Anfrage ist fehlgeschlagen.');error.status=response.status;throw error;}
    return result;
  } catch(error) {
    if(error.status)throw error;
    throw new Error('Server nicht erreichbar. Bitte Verbindung und aktuellen Datenstand prüfen.');
  } finally {clearTimeout(timeout);}
}

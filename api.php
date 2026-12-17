<?php
declare(strict_types=1);
define('VW_APP', true);
require __DIR__ . '/app/bootstrap.php';
require __DIR__ . '/app/Store.php';
headers_common();
function cookie_name(): string { return 'vw_session_' . substr(hash('sha256', app_base()), 0, 10); }
function set_auth_cookie(string $value, int $expires): void { setcookie(cookie_name(), $value, ['expires'=>$expires,'path'=>app_base(),'secure'=>secure_request(),'httponly'=>true,'samesite'=>'Lax']); }
function get_session(Store $s): array|false {
    $raw = $_COOKIE[cookie_name()] ?? ''; if (!is_string($raw) || strlen($raw) !== 43) return false;
    return $s->one('SELECT s.*,u.role FROM ' . $s->t('sessions') . ' s JOIN ' . $s->t('users') . ' u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>?', [hash('sha256',$raw),time()]);
}
function sign_in(Store $s, string $id): array {
    $raw=random_token(); $csrf=random_token(); $expires=time()+7*86400;
    $s->query('DELETE FROM ' . $s->t('sessions') . ' WHERE expires<=?', [time()]);
    $s->query('INSERT INTO ' . $s->t('sessions') . ' (token_hash,user_id,csrf,expires) VALUES(?,?,?,?)', [hash('sha256',$raw),$id,$csrf,$expires]);
    set_auth_cookie($raw,$expires); return ['user'=>$s->user($id),'csrf'=>$csrf];
}
try {
    $method=$_SERVER['REQUEST_METHOD'] ?? 'GET'; $path=$_GET['route'] ?? '';
    demand(is_string($path),400,'Ungültige Route.');
    if($method!=='GET')origin_check();
    if(!installed()) { if($path==='/api/session'&&$method==='GET')json_out(['user'=>null,'setupRequired'=>true]); throw new WebError(503,'Bitte zuerst den Installationsassistenten abschließen.'); }
    $config=load_config();
    try { $s=new Store(connect_database($config),$config['prefix']); }
    catch(PDOException) { throw new WebError(503,'Die Datenbank ist nicht erreichbar. Bitte den Hoster oder die gespeicherten Datenbank-Zugangsdaten prüfen.'); }
    demand((int)($s->one('SELECT installed FROM '.$s->t('settings').' WHERE id=1')['installed']??0)===1,503,'Die Datenbank ist nicht vollständig eingerichtet. Bitte die Sicherung prüfen.');
    $session=get_session($s);
    if($path==='/api/session'&&$method==='GET')json_out($session?['user'=>$s->user($session['user_id']),'csrf'=>$session['csrf'],'setupRequired'=>false]:['user'=>null,'setupRequired'=>false]);
    if($path==='/api/login'&&$method==='POST'){
        $s->rate('login-ip:'.($_SERVER['REMOTE_ADDR']??''),40);$b=input();fields($b,['email','password']);$mail=valid_email($b['email']??null);$s->rate('login-email:'.$mail);
        demand(is_string($b['password']??null)&&strlen($b['password'])<=128,400,'Passwort fehlt.');
        $user=$s->one('SELECT * FROM '.$s->t('users').' WHERE email=?',[$mail]);
        $dummy='sha384:$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.';
        $valid=password_matches($b['password'],$user['password_hash']??$dummy);
        demand($user!==false&&$valid,401,'E-Mail-Adresse oder Passwort ist falsch.');json_out(sign_in($s,$user['id']));
    }
    if($path==='/api/register'&&$method==='POST'){
        $s->rate('register:'.($_SERVER['REMOTE_ADDR']??''),15);$b=input();fields($b,['token','name','password']);
        $raw=strval_checked($b['token']??null,'Einladung',100);$inv=$s->one('SELECT * FROM '.$s->t('invitations').' WHERE token_hash=? AND expires>?',[hash('sha256',$raw),time()]);demand($inv!==false,400,'Die Einladung ist ungültig oder abgelaufen.');
        $name=strval_checked($b['name']??null,'Name',80);$hash=password_make(valid_password($b['password']??null));$id=new_id();
        $s->tx(function()use($s,$inv,$name,$hash,$id){
            demand($s->one('SELECT token_hash FROM '.$s->t('invitations').' WHERE token_hash=? AND expires>?',[$inv['token_hash'],time()])!==false,400,'Einladung bereits verwendet.');
            demand($s->one('SELECT id FROM '.$s->t('users').' WHERE email=? OR name=?',[$inv['email'],$name])===false,409,'E-Mail-Adresse oder Name bereits vergeben.');
            $s->query('INSERT INTO '.$s->t('users').' (id,name,email,password_hash,role,created_at) VALUES(?,?,?,?,?,?)',[$id,$name,$inv['email'],$hash,'member',time()]);
            $s->query('DELETE FROM '.$s->t('invitations').' WHERE token_hash=?',[$inv['token_hash']]);$s->bump();
        });json_out(sign_in($s,$id),201);
    }
    demand($session!==false,401,'Bitte erneut anmelden.');
    if($method!=='GET')demand(is_string($_SERVER['HTTP_X_CSRF_TOKEN']??null)&&hash_equals($session['csrf'],$_SERVER['HTTP_X_CSRF_TOKEN']),403,'Ungültige Sitzung. Bitte neu laden.');
    $admin=function()use($session){demand($session['role']==='admin',403,'Nur die Teamverwaltung darf diese Aktion ausführen.');};
    if($path==='/api/logout'&&$method==='POST'){$s->query('DELETE FROM '.$s->t('sessions').' WHERE token_hash=?',[$session['token_hash']]);set_auth_cookie('',time()-3600);json_out(['ok'=>true]);}
    if($path==='/api/password'&&$method==='POST'){
        $s->rate('password:'.$session['user_id'],10);$b=input();fields($b,['currentPassword','newPassword']);$new=valid_password($b['newPassword']??null);demand(is_string($b['currentPassword']??null)&&strlen($b['currentPassword'])<=128,400,'Bisheriges Passwort fehlt.');
        $user=$s->one('SELECT * FROM '.$s->t('users').' WHERE id=?',[$session['user_id']]);demand(password_matches($b['currentPassword'],$user['password_hash']),400,'Bisheriges Passwort ist falsch.');$hash=password_make($new);
        $s->tx(function()use($s,$session,$hash){$s->query('UPDATE '.$s->t('users').' SET password_hash=? WHERE id=?',[$hash,$session['user_id']]);$s->query('DELETE FROM '.$s->t('sessions').' WHERE user_id=? AND token_hash<>?',[$session['user_id'],$session['token_hash']]);});json_out(['ok'=>true]);
    }
    if($path==='/api/state'&&$method==='GET')json_out($s->snapshot());
    if($path==='/api/backup'&&$method==='GET'){$admin();$state=$s->snapshot();json_out(['format'=>'vereinswerk-events-v1','exportedAt'=>gmdate('c'),'teamName'=>$state['teamName'],'events'=>$state['events']]);}
    if($path==='/api/invitations'&&$method==='POST'){
        $admin();$s->rate('invite:'.$session['user_id'],40);$b=input();fields($b,['email']);$mail=valid_email($b['email']??null);demand($s->one('SELECT id FROM '.$s->t('users').' WHERE email=?',[$mail])===false,409,'Diese Person hat bereits einen Zugang.');$raw=random_token();$expires=time()+7*86400;
        $s->query('INSERT INTO '.$s->t('invitations').' (token_hash,email,expires,created_by) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE token_hash=VALUES(token_hash),expires=VALUES(expires),created_by=VALUES(created_by)',[hash('sha256',$raw),$mail,$expires,$session['user_id']]);json_out(['token'=>$raw,'email'=>$mail,'expires'=>$expires*1000],201);
    }
    if($path==='/api/examples'&&$method==='POST'){
        $admin();input();$s->tx(function()use($s){demand((int)$s->one('SELECT COUNT(*) AS n FROM '.$s->t('events'))['n']===0,409,'Beispiele können nur in eine leere Datenbank geladen werden.');foreach(app_templates() as $t)$s->addEvent(make_event($t,$t['date'],$t['title'],true));$s->bump();});json_out(['ok'=>true],201);
    }
    if($path==='/api/import'&&$method==='POST'){
        $admin();$b=input();fields($b,['events']);demand(is_array($b['events']??null)&&count($b['events'])>0&&count($b['events'])<=100,400,'Bitte 1 bis 100 Veranstaltungen importieren.');$events=array_map('import_event',$b['events']);
        $s->tx(function()use($s,$events){demand((int)$s->one('SELECT COUNT(*) AS n FROM '.$s->t('events'))['n']===0,409,'Import nur in eine leere Datenbank möglich.');foreach($events as $e)$s->addEvent($e);$s->bump();});json_out(['ok'=>true,'count'=>count($events)],201);
    }
    if($path==='/api/events'&&$method==='POST'){
        $b=input();fields($b,['template','title','date']);$template=null;foreach(app_templates() as $t)if($t['id']===($b['template']??null))$template=$t;demand($template!==null,400,'Unbekannte Vorlage.');
        $event=make_event($template,valid_date($b['date']??null),strval_checked(($b['title']??'')?:$template['title'],'Name',80));$creator=$s->user($session['user_id'])['name'];
        foreach($event['tasks'] as &$task)if(!$s->one('SELECT id FROM '.$s->t('users').' WHERE name=?',[$task['person']]))$task['person']=$creator;unset($task);
        $s->tx(function()use($s,$event){$s->addEvent($event);$s->bump();});json_out(['id'=>$event['id']],201);
    }
    if(preg_match('~^/api/events/([a-zA-Z0-9-]+)$~D',$path,$m)&&$method==='PATCH'){
        $b=input();fields($b,['revision','date','notes']);$rev=valid_revision($b['revision']??null);demand(count($b)>1,400,'Keine Änderung angegeben.');$date=array_key_exists('date',$b)?valid_date($b['date']):null;
        if(array_key_exists('notes',$b))demand(is_string($b['notes'])&&strlen($b['notes'])<=80000&&preg_match_all('/./us',$b['notes'])<=20000,400,'Notizen dürfen höchstens 20000 Zeichen enthalten.');
        $s->tx(function()use($s,$b,$rev,$date,$m){$e=$s->one('SELECT * FROM '.$s->t('events').' WHERE id=?',[$m[1]]);demand($e!==false,404,'Veranstaltung nicht gefunden.');demand((int)$e['revision']===$rev,409,'Die Veranstaltung wurde inzwischen geändert. Der aktuelle Stand wurde geladen. Bitte deine Eingabe prüfen und erneut speichern.');$s->query('UPDATE '.$s->t('events').' SET date=?,notes=?,revision=revision+1 WHERE id=?',[$date??$e['date'],$b['notes']??$e['notes'],$m[1]]);$s->bump();});json_out(['ok'=>true]);
    }
    if(preg_match('~^/api/events/([a-zA-Z0-9-]+)/tasks$~D',$path,$m)&&$method==='POST'){
        $b=input();fields($b,['title','category','person','offset']);$title=strval_checked($b['title']??null,'Aufgabe',160);$person=strval_checked($b['person']??null,'Verantwortlich',80);
        demand(in_array($b['category']??'',VW_CATEGORIES,true),400,'Unbekannter Aufgabenbereich.');demand(is_int($b['offset']??null)&&$b['offset']>=-730&&$b['offset']<=0,400,'Ungültige Aufgabenfrist.');
        $s->tx(function()use($s,$b,$title,$person,$m){demand($s->one('SELECT id FROM '.$s->t('events').' WHERE id=?',[$m[1]])!==false,404,'Veranstaltung nicht gefunden.');demand($s->knownPerson($person),400,'Unbekannte zuständige Person.');$s->query('INSERT INTO '.$s->t('tasks').' (id,event_id,title,category,person,day_offset) VALUES(?,?,?,?,?,?)',[new_id(),$m[1],$title,$b['category'],$person,$b['offset']]);$s->bump();});json_out(['ok'=>true],201);
    }
    if(preg_match('~^/api/tasks/([a-zA-Z0-9-]+)$~D',$path,$m)&&$method==='PATCH'){
        $b=input();fields($b,['revision','done','person']);$rev=valid_revision($b['revision']??null);demand(count($b)>1,400,'Keine Änderung angegeben.');if(array_key_exists('done',$b))demand(is_bool($b['done']),400,'Ungültiger Aufgabenstatus.');if(array_key_exists('person',$b))strval_checked($b['person'],'Verantwortlich',80);
        $s->tx(function()use($s,$b,$rev,$m){$task=$s->one('SELECT * FROM '.$s->t('tasks').' WHERE id=?',[$m[1]]);demand($task!==false,404,'Aufgabe nicht gefunden.');demand((int)$task['revision']===$rev,409,'Die Aufgabe wurde inzwischen geändert. Der aktuelle Stand wurde geladen. Bitte erneut prüfen.');if(isset($b['person']))demand($s->knownPerson($b['person']),400,'Unbekannte zuständige Person.');$s->query('UPDATE '.$s->t('tasks').' SET done=?,person=?,revision=revision+1 WHERE id=?',[isset($b['done'])?(int)$b['done']:(int)$task['done'],$b['person']??$task['person'],$m[1]]);$s->bump();});json_out(['ok'=>true]);
    }
    throw new WebError(404,'Nicht gefunden.');
} catch(WebError $e){json_out(['error'=>$e->getMessage()],$e->status);}
catch(Throwable $e){error_log('vereinswerk API failed: '.get_class($e));json_out(['error'=>'Serverfehler. Bitte später erneut versuchen.'],500);}

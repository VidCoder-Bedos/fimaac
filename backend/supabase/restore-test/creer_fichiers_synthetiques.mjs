// CI uniquement : crée trois jeux distincts et exclusivement des octets factices.
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
if(process.argv.length!==4)throw new Error('Inventaire et répertoire de travail requis');
const data=JSON.parse(await readFile(process.argv[2],'utf8'));
const values=['abc','xyz'], sha=s=>createHash('sha256').update(s).digest('hex');
if(data?.version!==1 || !Array.isArray(data.documents) || data.documents.length!==2 || new Set(data.documents.map(x=>x.id)).size!==2 || new Set(data.documents.map(x=>x.sha256)).size!==2)throw new Error('Jeu synthétique invalide');
for(const d of data.documents)if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(d.id)||d.taille!==3||!values.some(s=>sha(s)===d.sha256))throw new Error('Pièce synthétique invalide');
const dirs=['source','copie','restaure'].map(x=>join(process.argv[3],x));
for(const dir of dirs)await mkdir(dir,{mode:0o700});
for(const d of data.documents){const texte=values.find(s=>sha(s)===d.sha256);await writeFile(join(dirs[0],d.id),texte,{mode:0o600,flag:'wx'});await copyFile(join(dirs[0],d.id),join(dirs[1],d.id),constants.COPYFILE_EXCL);await copyFile(join(dirs[1],d.id),join(dirs[2],d.id),constants.COPYFILE_EXCL);}

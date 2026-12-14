export function comparerMigrations(snapshot:unknown,dossier?:string):Promise<{manqueDistant:Array<{version:string;name:string;anterieure:boolean}>;manqueLocal:string[];differents:string[]}>;

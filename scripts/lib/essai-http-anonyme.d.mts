export function essayerHttpAnonyme(options: {
  projet?: string;
  clePubliable?: string;
  confirmation?: string;
  autorisation?: string;
  transport?: typeof fetch;
  timeoutMs?: number;
  totalMs?: number;
}): Promise<{ok:boolean;etape:string;refuses:number}>;

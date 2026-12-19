export type Relay={
 serve:(handler:(data:any)=>Promise<any>,signal:AbortSignal)=>void
 call:(body:any,signal?:AbortSignal)=>Promise<any>
}
export function openRelay(code:string,transport?:typeof fetch):Promise<Relay>

// The portable build embeds assets by name. Keep user-supplied photos and
// saved album records independent from the bundle being used to view them.
export function media(path:string){
 const files=(window as Window & {lingyuMedia?:Record<string,string>}).lingyuMedia
 return files?.[path]??path
}

// Mirror the painting breakpoint in style.css. Printed keepsakes still use the original.
export function sceneArt(name:'lake'|'emblems'){
 const small=window.matchMedia?.('(max-width:1024px)').matches
 return media('./art/'+name+(small?'-sm':'')+'.webp')
}

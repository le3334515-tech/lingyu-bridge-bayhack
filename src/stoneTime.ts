import {approachTime} from './scene.ts'

export const stoneApproach=3.35
// Walk at 1.25×, then ease back to normal speed over the last 1.1 s of the reach.
// Integrating this speed keeps both position and velocity continuous at release.
const ramp=1.1
const extraSpeed=(approachTime-stoneApproach)/(stoneApproach-ramp/2)

export function stoneTime(clock:number):number{
 const t=clock-stoneApproach
 if(t>=0)return t
 return t+extraSpeed*(t<=-ramp?t+ramp/2:-t*t/(2*ramp))
}

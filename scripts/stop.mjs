import {requestExit} from './service.mjs'
const done=await requestExit(process.env.PORT||5196)
console.log(done?'同网入口已关闭，记录保存在本机。':'当前目录没有运行中的同网服务。')

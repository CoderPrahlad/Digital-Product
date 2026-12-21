import nextEnv from '@next/env'
import {spawn} from 'node:child_process'
nextEnv.loadEnvConfig(process.cwd(),process.argv[2]==='dev')
const child=spawn(process.execPath,['node_modules/next/dist/bin/next',process.argv[2],'-H','127.0.0.1','-p','3000',...(process.argv[2]==='dev'?['--webpack']:[])],{stdio:'inherit',env:{...process.env,STORE_URL:'http://127.0.0.1:3000'}})
child.on('exit',code=>{process.exitCode=code??1})

import { betterAuth } from 'better-auth';
import { anonymous } from 'better-auth/plugins';
import { APIError } from 'better-auth/api';
import nodemailer from 'nodemailer';
import { Database } from './db.js';
import { lockGames } from './platform.js';
import { StudyService } from './study.js';

export function createAuth(db:Database,study:StudyService) {
  const origin=process.env.BETTER_AUTH_URL??'http://localhost:8080';
  const secret=process.env.BETTER_AUTH_SECRET;
  if(!secret||secret.length<32)throw new Error('Set BETTER_AUTH_SECRET to a random secret of at least 32 characters.');
  const mail=nodemailer.createTransport({host:process.env.MAIL_HOST??'127.0.0.1',port:Number(process.env.MAIL_PORT??1025),secure:process.env.MAIL_TLS==='true',...(process.env.MAIL_USER?{auth:{user:process.env.MAIL_USER,pass:process.env.MAIL_PASSWORD}}:{})});
  const send=async(email:string,subject:string,url:string)=>{await mail.sendMail({from:process.env.MAIL_FROM??'RookAxis <accounts@rookaxis.local>',to:email,subject,text:`${subject}\n\n${url}\n\nIf you did not request this, you can ignore this email.`});};
  return betterAuth({
    database:db.pool,baseURL:origin,basePath:'/api/auth',secret,trustedOrigins:[origin],
    emailAndPassword:{enabled:true,requireEmailVerification:true,minPasswordLength:10,maxPasswordLength:128,revokeSessionsOnPasswordReset:true,
      sendResetPassword:async({user,url})=>send(user.email,'Reset your RookAxis password',url)},
    emailVerification:{sendOnSignUp:true,autoSignInAfterVerification:true,sendVerificationEmail:async({user,url})=>send(user.email,'Verify your RookAxis email',url)},
    user:{deleteUser:{enabled:true,sendDeleteAccountVerification:async({user,url})=>send(user.email,'Confirm deletion of your RookAxis account',url)}},
    session:{expiresIn:60*60*24*7,updateAge:60*60*24,cookieCache:{enabled:false}},
    rateLimit:{enabled:true,window:60,max:60,storage:'database',customRules:{'/sign-in/email':{window:60,max:8},'/sign-up/email':{window:3600,max:10},'/sign-in/anonymous':{window:3600,max:20}}},
    plugins:[anonymous({generateName:()=>`Guest ${Math.random().toString(36).slice(2,6).toUpperCase()}`,disableDeleteAnonymousUser:true})],
    advanced:{useSecureCookies:origin.startsWith('https:')},
    databaseHooks:{user:{delete:{before:async user=>{
      await db.transaction(async tx=>{
        await lockGames(tx);
        if((await tx.query('SELECT 1 FROM user_active_games WHERE user_id=$1',[user.id])).rows.length)throw new APIError('CONFLICT',{message:'Finish your live game before deleting your account.'});
        await study.revokeAll(tx,user.id);
        await tx.query('DELETE FROM matchmaking_queue WHERE user_id=$1',[user.id]);
      });
    }}}}
  });
}

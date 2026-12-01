import Form from '../form';
export default function Login(){return <section className="login"><h1>登录工作区</h1>
  <Form url="/api/session" method="POST" label="登录">
    <label>演示账号<input name="username" autoComplete="username" maxLength={100} required/></label>
    <label>口令<input name="password" type="password" autoComplete="current-password" maxLength={256} required/></label>
  </Form></section>;}

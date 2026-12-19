import {useRef} from 'react'
export function Cloud({connected,pending,status,run,off}){
 const field=useRef()
 return <section className="panel cloud"><div className="row"><h2>GitHub 复盘备份</h2><span className="chip">{connected?'本页已连接':'未连接'}</span></div>
 <p>同步每日总结和个股记录到 shinancao/ma5-reviews 私有仓库。连接时合并历史，之后每次保存自动上传。换设备后重新连接即可恢复。</p>
 {!connected&&<><details><summary>首次设置 · 创建仓库与授权</summary>
 <p>1. <a href="https://github.com/new?name=ma5-reviews&visibility=private" target="_blank" rel="noopener noreferrer">创建 ma5-reviews</a>，选择 Private 并开启 Add README。</p>
 <p>2. <a href="https://github.com/settings/personal-access-tokens/new?name=MA5%20Review%20Backup&target_name=shinancao&contents=write&expires_in=90" target="_blank" rel="noopener noreferrer">创建细粒度令牌</a>。选 Only select repositories，只选 ma5-reviews，Contents 选 Read and write。生成后在下方粘贴。</p>
 </details>
 <label>GitHub 细粒度令牌<input ref={field} type="password" autoComplete="off" placeholder="github_pat_…" spellCheck="false" disabled={pending}/></label>
 </>}
 <p>令牌只在本页内存中使用，刷新后需重连。请保存在个人密码管理器中。不要发到聊天里。</p>
 <div className="actions"><button className="primary" disabled={pending} onClick={()=>{const value=field.current?.value.trim();if(field.current)field.current.value='';run(value)}}>{pending?'同步中…':connected?'立即同步':'连接并同步复盘'}</button>{connected&&<button onClick={off} disabled={pending}>断开连接</button>}</div>
 {status&&<p role="status" className="call">{status}</p>}
 </section>
}

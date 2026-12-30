/**
 * Gọi POST /ask của ai_agent_law và đọc stream SSE.
 * Không dùng EventSource vì nó chỉ hỗ trợ GET.
 *
 * Định dạng server trả về:
 *   data: "<chuỗi JSON>"\n\n   (mỗi chunk text)
 *   event: sources\ndata: [<Source>]\n\n  (các file được trích dẫn, gửi sau text)
 *   event: done\ndata: \n\n    (kết thúc)
 */
export interface Source {
  doc_id: string
  file_name: string
  url: string // đường dẫn trên backend, ví dụ "/files/ab12cd34ef56"
  articles: string[]
  citations: number[]
}

/** Link tải file nguồn, đi qua proxy /api giống /ask */
export const sourceDownloadUrl = (s: Source) => `/api${s.url}`

interface IHistoryChat {
  role: 'user' | 'assistant',
  content: string,
}
export async function streamAsk(
  question: string,
  history: IHistoryChat[],
  onChunk: (text: string) => void,
  onSources: (sources: Source[]) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, history }),
    signal,
  })
  if (!res.ok || !res.body) {
    throw new Error(`Lỗi server: ${res.status} ${res.statusText}`)
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value.replace(/\r\n/g, '\n')

    let sep: number
    while ((sep = buffer.indexOf('\n\n')) !== -1) {
      const rawEvent = buffer.slice(0, sep)
      buffer = buffer.slice(sep + 2)

      let event = 'message'
      const dataLines: string[] = []
      for (const line of rawEvent.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim()
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''))
      }

      if (event === 'done') return
      if (dataLines.length === 0) continue
      const data = JSON.parse(dataLines.join('\n'))
      if (event === 'sources') onSources(data as Source[])
      else onChunk(data as string)
    }
  }
}

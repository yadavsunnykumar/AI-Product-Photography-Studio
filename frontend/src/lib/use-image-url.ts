import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

/** Images need the auth header, so fetch them as blobs rather than using a plain <img src>. */
export function useImageUrl(key: readonly string[], load: () => Promise<Blob>) {
  const { data, isError } = useQuery({ queryKey: key, queryFn: load, staleTime: Infinity })
  const [url, setUrl] = useState<string>()

  useEffect(() => {
    if (!data) return
    const next = URL.createObjectURL(data)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [data])

  return { url, isError }
}

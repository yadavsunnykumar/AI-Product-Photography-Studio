import { Camera, ImagePlus } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ACCEPT, MAX_UPLOAD_MB } from './validation'

export function UploadDropzone({ onFiles }: { onFiles: (files: File[]) => void }) {
  const [dragging, setDragging] = useState(false)
  const browse = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    onFiles(Array.from(event.target.files ?? []))
    event.target.value = '' // allow picking the same file again
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    onFiles(Array.from(event.dataTransfer.files))
  }

  return (
    <div
      data-testid="dropzone"
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={onDrop}
      className={cn(
        'flex flex-col items-center gap-3 rounded-xl border-2 border-dashed bg-card px-6 py-10 text-center transition-colors',
        dragging && 'border-primary bg-primary/5',
      )}
    >
      <ImagePlus className="size-8 text-primary" aria-hidden />
      <div>
        <p className="font-medium">Drag product photos here</p>
        <p className="text-sm text-muted-foreground">
          JPG, PNG or WEBP, up to {MAX_UPLOAD_MB} MB each
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" onClick={() => browse.current?.click()}>
          <ImagePlus aria-hidden /> Choose files
        </Button>
        <Button type="button" variant="outline" onClick={() => camera.current?.click()}>
          <Camera aria-hidden /> Take photo
        </Button>
      </div>
      <input
        ref={browse}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        aria-label="Choose image files"
        onChange={onChange}
      />
      <input
        ref={camera}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        hidden
        aria-label="Take a photo"
        onChange={onChange}
      />
    </div>
  )
}

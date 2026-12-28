import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { fieldClasses } from '@/components/ui/input'
import type { ProjectDetail } from '@/features/projects/types'
import { errorMessage } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import { generationService } from './generation-service'
import { ASPECT_RATIOS, PRODUCT_TYPES, STYLES } from './types'
import { generationsKey } from './use-generations'

const schema = z.object({
  uploaded_image_id: z.string(),
  style: z.enum(STYLES.map((s) => s.value)),
  aspect_ratio: z.enum(ASPECT_RATIOS),
  variations: z.number().int().min(1).max(4),
  product_type: z.string(),
  model_gender: z.enum(['female', 'male']),
})
type Values = z.infer<typeof schema>

const select = cn(fieldClasses, 'h-10')

export function GeneratePanel({ project }: { project: ProjectDetail }) {
  const queryClient = useQueryClient()
  const images = project.uploaded_images
  const { register, handleSubmit, control } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      uploaded_image_id: images[0]?.id,
      style: 'studio',
      aspect_ratio: '4:5',
      variations: 1,
      product_type: '',
      model_gender: 'female',
    },
  })
  const style = useWatch({ control, name: 'style' })

  const create = useMutation({
    mutationFn: (values: Values) => {
      const { product_type, model_gender, ...rest } = values
      // The selected photo may have been deleted or replaced since the form was filled in.
      const source = images.find((i) => i.id === values.uploaded_image_id) ?? images[0]
      return generationService.create({
        ...rest,
        uploaded_image_id: source.id,
        ...(product_type && { product_type }),
        ...(values.style === 'model' && { model_gender }),
      })
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: generationsKey(project.id) }),
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Generate catalogue images</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={handleSubmit((values) => create.mutate(values))}
          aria-label="Generate images"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FormField label="Source photo">
              {(props) => (
                <select {...props} className={select} {...register('uploaded_image_id')}>
                  {images.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.original_filename}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
            <FormField label="Product type">
              {(props) => (
                <select {...props} className={select} {...register('product_type')}>
                  <option value="">Not specified</option>
                  {PRODUCT_TYPES[project.category].map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
            <FormField label="Style">
              {(props) => (
                <select {...props} className={select} {...register('style')}>
                  {STYLES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
            <FormField label="Aspect ratio">
              {(props) => (
                <select {...props} className={select} {...register('aspect_ratio')}>
                  {ASPECT_RATIOS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              )}
            </FormField>
            <FormField label="Variations">
              {(props) => (
                <select
                  {...props}
                  className={select}
                  {...register('variations', { valueAsNumber: true })}
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
            {style === 'model' && (
              <FormField label="Model">
                {(props) => (
                  <select {...props} className={select} {...register('model_gender')}>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                  </select>
                )}
              </FormField>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Your photo is sent to OpenAI, and each image is billed to your API key.
          </p>
          {create.isError && (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage(create.error)}
            </p>
          )}
          <Button disabled={create.isPending}>
            <Sparkles aria-hidden /> {create.isPending ? 'Starting…' : 'Generate'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

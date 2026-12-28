import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { fieldClasses, Input } from '@/components/ui/input'
import type { ProjectDetail } from '@/features/projects/types'
import { errorMessage } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import { generationService } from './generation-service'
import {
  ASPECT_RATIOS,
  BACKGROUNDS,
  CUSTOM_BACKGROUND,
  LIGHTING,
  POSES,
  PRODUCT_TYPES,
  STYLE_HINTS,
  STYLES,
} from './types'
import { generationsKey } from './use-generations'

const schema = z.object({
  uploaded_image_id: z.string(),
  style: z.enum(STYLES.map((s) => s.value)),
  aspect_ratio: z.enum(ASPECT_RATIOS),
  variations: z.number().int().min(1).max(4),
  product_type: z.string(),
  model_gender: z.enum(['female', 'male']),
  on_model: z.boolean(),
  model_appearance: z.string().max(200),
  pose: z.string(),
  background: z.string(),
  custom_background: z.string().max(200),
  lighting: z.string(),
})
type Values = z.infer<typeof schema>

const select = cn(fieldClasses, 'h-10')
const options = (list: { value: string; label: string }[]) =>
  list.map((o) => (
    <option key={o.label} value={o.value}>
      {o.label}
    </option>
  ))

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
      on_model: false,
      model_appearance: '',
      pose: '',
      background: '',
      custom_background: '',
      lighting: '',
    },
  })
  const [style, onModel, background] = useWatch({
    control,
    name: ['style', 'on_model', 'background'],
  })
  const plainWhite = style === 'white_background'
  const showModel = style === 'model' || (!plainWhite && onModel)

  const create = useMutation({
    mutationFn: (values: Values) => {
      const { uploaded_image_id, style, aspect_ratio, variations, product_type } = values
      // The selected photo may have been deleted or replaced since the form was filled in.
      const source = images.find((i) => i.id === uploaded_image_id) ?? images[0]
      const white = style === 'white_background'
      const worn = style === 'model' || (!white && values.on_model)
      const backdrop =
        values.background === CUSTOM_BACKGROUND ? values.custom_background : values.background
      const optional = {
        product_type,
        lighting: values.lighting,
        background: white ? '' : backdrop.trim(),
        model_gender: worn ? values.model_gender : '',
        model_appearance: worn ? values.model_appearance.trim() : '',
        pose: worn ? values.pose : '',
      }
      return generationService.create({
        style,
        aspect_ratio,
        variations,
        uploaded_image_id: source.id,
        ...Object.fromEntries(Object.entries(optional).filter(([, value]) => value)),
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
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Style</legend>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {STYLES.map((s) => (
                <label
                  key={s.value}
                  className="cursor-pointer rounded-lg border p-3 has-checked:border-primary has-checked:bg-muted has-focus-visible:ring-2 has-focus-visible:ring-ring"
                >
                  <input
                    type="radio"
                    value={s.value}
                    className="sr-only"
                    aria-label={s.label}
                    {...register('style')}
                  />
                  <span className="block text-sm font-medium">{s.label}</span>
                  <span className="block text-xs text-muted-foreground">
                    {STYLE_HINTS[s.value]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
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
            <FormField label="Lighting">
              {(props) => (
                <select {...props} className={select} {...register('lighting')}>
                  {options(LIGHTING)}
                </select>
              )}
            </FormField>
            {!plainWhite && (
              <FormField label="Background">
                {(props) => (
                  <select {...props} className={select} {...register('background')}>
                    {options(BACKGROUNDS)}
                    <option value={CUSTOM_BACKGROUND}>Describe your own…</option>
                  </select>
                )}
              </FormField>
            )}
            {!plainWhite && background === CUSTOM_BACKGROUND && (
              <FormField label="Your background">
                {(props) => (
                  <Input
                    {...props}
                    maxLength={200}
                    placeholder="e.g. Jaipur courtyard at sunset"
                    {...register('custom_background')}
                  />
                )}
              </FormField>
            )}
          </div>
          {!plainWhite && style !== 'model' && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register('on_model')} /> Show on a model
            </label>
          )}
          {showModel && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <FormField label="Model">
                {(props) => (
                  <select {...props} className={select} {...register('model_gender')}>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                  </select>
                )}
              </FormField>
              <FormField label="Model appearance">
                {(props) => (
                  <Input
                    {...props}
                    maxLength={200}
                    placeholder="e.g. South Indian, long hair"
                    {...register('model_appearance')}
                  />
                )}
              </FormField>
              <FormField label="Pose">
                {(props) => (
                  <select {...props} className={select} {...register('pose')}>
                    {options(POSES)}
                  </select>
                )}
              </FormField>
            </div>
          )}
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

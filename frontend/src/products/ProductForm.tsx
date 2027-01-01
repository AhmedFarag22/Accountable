import { useForm } from 'react-hook-form'
import { useSaveProduct } from '../api/products'
import type { Product } from '../api/types'
import { NameField, TextArea, TextField } from '../components/fields'
import { FormPanel, LONG_RULES, MONEY_RULES, NAME_RULES, orNull, saveOrShowErrors } from '../components/FormPanel'
import { parseMoney, priceInput } from '../lib/money'

const startingValues = (product?: Product) => ({
  name: product?.name ?? '',
  // Starts empty, so nobody saves a free product by accident (R57).
  price: product ? priceInput(product.unit_price_cents) : '',
  description: product?.description ?? '',
})

export function ProductForm({ product, onClose }: { product?: Product; onClose: () => void }) {
  const save = useSaveProduct(product?.id)
  const form = useForm({ defaultValues: startingValues(product) })
  const { register, formState } = form

  const submit = form.handleSubmit(async (values) => {
    const input = {
      name: values.name,
      description: orNull(values.description),
      unit_price_cents: parseMoney(values.price)!,
    }
    if (await saveOrShowErrors(form, () => save.mutateAsync(input), { unit_price_cents: 'price' })) onClose()
  })

  return (
    <FormPanel
      title={product ? 'Edit product' : 'Add product'}
      submitLabel={product ? 'Save changes' : 'Add product'}
      form={form}
      onSubmit={submit}
      onClose={onClose}
    >
      <NameField error={formState.errors.name?.message} {...register('name', NAME_RULES)} />
      <TextField
        label="Unit price in US dollars"
        inputMode="decimal"
        className="font-mono text-sm"
        placeholder="49.50"
        error={formState.errors.price?.message}
        {...register('price', MONEY_RULES)}
      />
      <TextArea
        label="Description"
        optional
        error={formState.errors.description?.message}
        {...register('description', LONG_RULES)}
      />
    </FormPanel>
  )
}

import { useProducts } from '../api/products'
import type { Product } from '../api/types'
import type { Column } from '../components/DataTable'
import { ArchivedLabel } from '../components/labels'
import { RecordLink } from '../components/RecordLink'
import { RecordsPage } from '../components/RecordsPage'
import { formatPrice } from '../lib/money'
import { ArchiveIconButton } from './ArchiveButton'
import { ProductForm } from './ProductForm'

const COLUMNS: Column<Product>[] = [
  {
    id: 'name',
    header: 'Name',
    width: '32%',
    value: (row) => row.name,
    cell: (row) => (
      <span className="flex items-center gap-2.5">
        <span className="truncate">
          <RecordLink kind="products" id={row.id} name={row.name} strong />
        </span>
        {row.archived && <ArchivedLabel />}
      </span>
    ),
  },
  { id: 'description', header: 'Description', value: (row) => row.description },
  {
    id: 'price',
    header: 'Unit price',
    width: '17%',
    value: (row) => row.unit_price_cents,
    cell: (row) => formatPrice(row.unit_price_cents),
    numeric: true,
  },
]
const searchIn = (row: Product) => [row.name, row.description]
const FILTER = {
  name: 'status',
  label: 'Status',
  options: ['Active', 'Archived'],
  value: (row: Product) => (row.archived ? 'Archived' : 'Active'),
  startOn: 'Active',
}

export function ProductsPage() {
  return (
    <RecordsPage
      kind="products"
      title="Products"
      noun="product"
      query={useProducts()}
      columns={COLUMNS}
      searchIn={searchIn}
      defaultSort="name"
      filter={FILTER}
      whyAdd="Add the first thing you sell to start your price list."
      form={(product, close) => <ProductForm product={product} onClose={close} />}
      archiveButton={(product) => <ArchiveIconButton product={product} />}
    />
  )
}

import { useParams } from 'react-router'
import { useProducts } from '../api/products'
import { AddedBy } from '../components/AddedBy'
import { ArchivedLabel } from '../components/labels'
import { Detail, Details, Panel, RecordPage } from '../components/RecordPage'
import { formatPrice } from '../lib/money'
import { ArchiveButton } from './ArchiveButton'
import { ProductForm } from './ProductForm'

export function ProductPage() {
  return (
    <RecordPage
      kind="products"
      noun="product"
      id={useParams().id}
      query={useProducts()}
      labels={(product) => product.archived && <ArchivedLabel />}
      form={(product, close) => <ProductForm product={product} onClose={close} />}
      archiveButton={(product) => <ArchiveButton product={product} />}
    >
      {(product) => (
        <div className="max-w-[760px]">
          <Panel title="Details">
            <Details>
              <Detail name="Unit price" numeric>
                {formatPrice(product.unit_price_cents)}
              </Detail>
              <Detail name="Description">{product.description}</Detail>
            </Details>
            <AddedBy record={product} />
          </Panel>
        </div>
      )}
    </RecordPage>
  )
}

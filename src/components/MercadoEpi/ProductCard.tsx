import React from 'react';

interface Product {
  id: number;
  name: string;
  price: number;
  category: string;
  type: string;
  image: string;
}

interface ProductCardProps {
  product: Product;
}

const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  return (
    <div className="bg-[var(--folio-surface)] border border-[var(--folio-line)] rounded-lg shadow-md overflow-hidden">
      <img src={product.image} alt={product.name} className="w-full h-48 object-cover" />
      <div className="p-4">
        <h3 className="text-lg font-semibold text-[var(--folio-text)] mb-2">{product.name}</h3>
        <p className="text-[var(--folio-accent)] font-medium mb-2">${product.price.toFixed(2)}</p>
        <p className="text-sm text-[var(--folio-muted)]">{product.category} - {product.type}</p>
      </div>
    </div>
  );
};

export default ProductCard;
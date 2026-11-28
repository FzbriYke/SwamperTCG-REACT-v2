import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import localCatalog from '../data/Products';
import { apiRequest, getEmbeddedItems } from '../services/api';

const ProductsContext = createContext(null);

const normalizeName = (value) => String(value || '').trim().toLowerCase();

const mapProduct = (product, previous = null) => {
  const existing = previous || localCatalog.find((item) => item.id === Number(product.id)) ||
    localCatalog.find((item) => normalizeName(item.name) === normalizeName(product.nombre));

  return {
    ...existing,
    id: Number(product.id),
    name: product.nombre,
    description: product.descripcion || '',
    price: Number(product.precio || 0),
    stock: Number(product.stock || 0),
    idioma: product.idioma || '',
    estado: product.estado || '',
    destacada: Boolean(product.destacada),
    // The published Producto model has no image field, so keep the matching
    // bundled image when one exists and use the catalog icon for new records.
    image: existing?.image || '/imagenes/iconoTcgmatch.png',
  };
};

const toApiProduct = (product) => ({
  nombre: product.name,
  descripcion: product.description,
  precio: Number(product.price),
  stock: Number(product.stock),
  idioma: product.idioma,
  estado: product.estado,
  destacada: Boolean(product.destacada),
});

export function ProductsProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refreshProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apiRequest('/api/productos');
      setProducts(getEmbeddedItems(response).map((product) => mapProduct(product)));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProducts();
  }, [refreshProducts]);

  const addProduct = async (data) => {
    const response = await apiRequest('/api/productos', {
      method: 'POST',
      body: toApiProduct(data),
    });
    const created = mapProduct(response, data);
    setProducts((current) => [...current, created]);
    return created;
  };

  const updateProduct = async (id, changes) => {
    const current = products.find((product) => product.id === Number(id));
    if (!current) throw new Error('No se encontró el producto que quieres actualizar.');
    const updated = { ...current, ...changes };
    const response = await apiRequest(`/api/productos/${id}`, {
      method: 'PUT',
      body: toApiProduct(updated),
    });
    const mapped = mapProduct(response, updated);
    setProducts((items) => items.map((product) => product.id === Number(id) ? mapped : product));
    return mapped;
  };

  const deleteProduct = async (id) => {
    await apiRequest(`/api/productos/${id}`, { method: 'DELETE' });
    setProducts((items) => items.filter((product) => product.id !== Number(id)));
  };

  const adjustStock = async (id, delta) => {
    const current = products.find((product) => product.id === Number(id));
    if (!current) throw new Error('No se encontró el producto que quieres actualizar.');
    return updateProduct(id, { stock: Math.max(0, current.stock + delta) });
  };

  return (
    <ProductsContext.Provider
      value={{ products, loading, error, refreshProducts, addProduct, updateProduct, deleteProduct, adjustStock }}
    >
      {children}
    </ProductsContext.Provider>
  );
}

export const useProducts = () => {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error('useProducts debe usarse dentro de <ProductsProvider>.');
  return ctx;
};

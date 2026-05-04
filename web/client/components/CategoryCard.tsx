import { Link } from "react-router-dom";
import type { Category } from "../shared/types/product.types";

interface CategoryCardProps {
  category: Category;
}

export default function CategoryCard({ category }: CategoryCardProps) {
  return (
    <Link
      to={`/catalog/${category.slug}`}
      className="flex flex-col items-center gap-4 p-6 rounded-lg hover:bg-white dark:hover:bg-gray-800 transition-colors h-full justify-center group bg-transparent dark:bg-gray-900 border border-transparent dark:border-gray-800"
    >
      <div className="w-24 h-24 flex items-center justify-center flex-shrink-0">
        <img
          src={category.imageUrl ?? "/placeholder-product.png"}
          alt={category.name}
          className="w-full h-full object-contain group-hover:scale-110 transition-transform"
        />
      </div>
      <span className="text-sm font-normal text-ggg-gray-600 dark:text-gray-300 text-center">{category.name}</span>
    </Link>
  );
}

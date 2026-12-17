import apiClient from "../api/client";
import { compressImageFile, compressImageFiles } from "../utils/imageCompress";

const API_ENDPOINT = "/admin/product";
const API_ENDPOINT_IMAGES = "/admin/product-images";
export const getAllProducts = async (params = {}) => {
    try {
        const queryParams = typeof params === "number" ? { page: params } : params;
        const response = await apiClient.get(`${API_ENDPOINT}`, { params: queryParams });
        return response.data;
    } catch (error) {
        console.error("Error fetching products:", error);
        throw error;
    }
};
export const createProduct = async (productData) => {
    try {
        const response = await apiClient.post(`${API_ENDPOINT}/create`, productData);
        return response.data;
    } catch (error) {
        console.error("Error creating product:", error);
        throw error;
    }
};
export const updateProduct = async (id, productData) => {
    try {
        const response = await apiClient.put(`${API_ENDPOINT}/update/${id}`, productData);
        return response.data;
    } catch (error) {
        console.error("Error updating product:", error);
        throw error;
    }
};
export const deleteProduct = async (id) => {
    try {
        const response = await apiClient.delete(`${API_ENDPOINT}/delete/${id}`);
        return response.data;
    } catch (error) {
        if (error.response?.status === 404 || error.response?.status === 405) {
            try {
                const fallback = await apiClient.delete(`/products/${id}`);
                return fallback.data;
            } catch {
                const legacy = await apiClient.delete(`/product/delete/${id}`);
                return legacy.data;
            }
        }
        console.error("Error deleting product:", error);
        throw error;
    }
};
export const findById = async (id) => {
    try {
        const response = await apiClient.get(`${API_ENDPOINT}/${id}`);
        return response.data;
    } catch (error) {
        console.error("Error fetching product by ID:", error);
        throw error;
    }
};

export const uploadProductImages = async (productId, images) => {
    try {
        const compressedImages = await compressImageFiles(images);
        const formData = new FormData();
        compressedImages.forEach((file) => formData.append("files", file));
        const response = await apiClient.post(`${API_ENDPOINT_IMAGES}/create/${productId}`, formData, {
            headers: { "Content-Type": "multipart/form-data" }
        });
        return response.data;
    } catch (error) {
        console.error("Error uploading product images:", error);
        throw error;
    }
};
export const getProductImages = async (productId) => {
    try {
        const response = await apiClient.get(`${API_ENDPOINT_IMAGES}/product/${productId}`);
        return response.data;
    } catch (error) {
        console.error("Error fetching product images:", error);
        throw error;
    }
};
export const deleteProductImage = async (imageId) => {
    try {
        const response = await apiClient.delete(`${API_ENDPOINT_IMAGES}/delete/${imageId}`);
        return response.data;
    } catch (error) {
        console.error("Error deleting product image:", error);
        throw error;
    }
};
export const updateProductStatus = async (id) => {
    try {
        const response = await apiClient.patch(`${API_ENDPOINT}/${id}/active`);
        return response.data;
    } catch (error) {
        console.error("Error updating product status:", error);
        throw error;
    }
};
export const updateProductFeatured = async (id) => {
    try {
        const response = await apiClient.patch(`${API_ENDPOINT}/${id}/featured`);
        return response.data;
    } catch (error) {
        console.error("Error updating product featured status:", error);
        throw error;
    }
};
export const updateProductStock = async (id, quantity) => {
    try {
        const response = await apiClient.patch(`${API_ENDPOINT}/${id}/stock`, null, { params: { quantity } });
        return response.data;
    } catch (error) {
        console.error("Error updating product stock quantity:", error);
        throw error;
    }
};
export const updateProductPrice = async (id, price) => {
    try {
        const response = await apiClient.patch(`${API_ENDPOINT}/${id}/price`, null, { params: { price } });
        return response.data;
    }
    catch (error) {
        console.error("Error updating product sale price:", error);
        throw error;
    }
};

export const updateProductSalePrice = async (id, salePrice) => {
    try {
        const response = await apiClient.patch(`${API_ENDPOINT}/${id}/sale-price`, null, { params: { salePrice } });
        return response.data;
    }
    catch (error) {
        console.error("Error updating product sale price:", error);
        throw error;
    }
};

export const updateImageDescription = async (file) => {
    try {
        const compressedFile = await compressImageFile(file);
        const formData = new FormData();
        formData.append("file", compressedFile);

        const response = await apiClient.post(
            `${API_ENDPOINT}/upload-description-image`,
            formData,
            {
                headers: { "Content-Type": "multipart/form-data" },
            }
        );

        return response.data;
    } catch (error) {
        console.error("Error uploading product image description:", error);
        throw error;
    }
};

export const deleteImageDescription = async (imageUrl) => {
    try {
        const response = await apiClient.delete(`${API_ENDPOINT}/delete/image-description`, {
            params: { imageUrl },
        });
        return response.data;
    } catch (error) {
        console.error("Error deleting product image description:", error);
        throw error;
    }
}
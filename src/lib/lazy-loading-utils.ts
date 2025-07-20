/**
 * Lazy Loading Utilities
 * Provides utilities for lazy loading components and resources
 */

import { lazy, Suspense, ComponentType, ReactNode } from 'react';

/**
 * Options for lazy loading components
 */
export interface LazyLoadOptions {
  fallback?: ReactNode;
  errorBoundary?: boolean;
  preload?: boolean;
  onError?: (error: Error) => void;
}

/**
 * Creates a lazy loaded component with improved error handling
 * @param importFn Function that imports the component
 * @param options Lazy loading options
 * @returns Lazy loaded component
 */
export function createLazyComponent<T extends ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
  options: LazyLoadOptions = {}
) {
  const LazyComponent = lazy(async () => {
    try {
      return await importFn();
    } catch (error) {
      if (options.onError) {
        options.onError(error instanceof Error ? error : new Error(String(error)));
      }
      
      // Return a fallback component on error
      return {
        default: (() => options.fallback || null) as unknown as T
      };
    }
  });
  
  // Preload the component if requested
  if (options.preload) {
    importFn().catch(error => {
      if (options.onError) {
        options.onError(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }
  
  // Return a component that wraps the lazy component in a Suspense
  return function LazyLoadedComponent(props: any) {
    return (
      <Suspense fallback={options.fallback || null}>
        <LazyComponent {...props} />
      </Suspense>
    );
  };
}

/**
 * Preloads a component without rendering it
 * @param importFn Function that imports the component
 * @returns Promise that resolves when the component is loaded
 */
export function preloadComponent<T extends ComponentType<any>>(
  importFn: () => Promise<{ default: T }>
): Promise<void> {
  return importFn().then(() => {}).catch(() => {});
}

/**
 * Creates a resource loader for non-component resources
 * @param loadFn Function that loads the resource
 * @returns Object with load and get methods
 */
export function createResourceLoader<T>(loadFn: () => Promise<T>) {
  let resource: T | null = null;
  let loading = false;
  let error: Error | null = null;
  let loadPromise: Promise<T> | null = null;
  
  return {
    /**
     * Loads the resource if not already loaded
     */
    load: async (): Promise<T> => {
      if (resource) return resource;
      if (loading && loadPromise) return loadPromise;
      
      loading = true;
      error = null;
      
      loadPromise = loadFn()
        .then(result => {
          resource = result;
          loading = false;
          return result;
        })
        .catch(err => {
          error = err instanceof Error ? err : new Error(String(err));
          loading = false;
          throw error;
        });
      
      return loadPromise;
    },
    
    /**
     * Gets the resource if loaded, otherwise returns null
     */
    get: (): T | null => resource,
    
    /**
     * Checks if the resource is currently loading
     */
    isLoading: (): boolean => loading,
    
    /**
     * Gets the error if loading failed
     */
    getError: (): Error | null => error,
    
    /**
     * Resets the loader, clearing the cached resource
     */
    reset: (): void => {
      resource = null;
      loading = false;
      error = null;
      loadPromise = null;
    }
  };
}

/**
 * Creates a batch loader for loading multiple resources efficiently
 * @param loaders Map of resource loaders
 * @returns Batch loader object
 */
export function createBatchLoader<T extends Record<string, any>>(
  loaders: { [K in keyof T]: () => Promise<T[K]> }
) {
  const resources: Partial<T> = {};
  const errors: Record<string, Error> = {};
  
  return {
    /**
     * Loads all resources in parallel
     */
    loadAll: async (): Promise<T> => {
      const keys = Object.keys(loaders) as Array<keyof T>;
      const promises = keys.map(key => 
        loaders[key]()
          .then(result => {
            resources[key] = result;
            return result;
          })
          .catch(err => {
            errors[key as string] = err instanceof Error ? err : new Error(String(err));
            throw err;
          })
      );
      
      await Promise.allSettled(promises);
      
      // If all promises failed, throw an error
      if (Object.keys(errors).length === keys.length) {
        throw new Error('All resources failed to load');
      }
      
      return resources as T;
    },
    
    /**
     * Loads a specific resource
     */
    load: async <K extends keyof T>(key: K): Promise<T[K]> => {
      try {
        const result = await loaders[key]();
        resources[key] = result;
        return result;
      } catch (err) {
        errors[key as string] = err instanceof Error ? err : new Error(String(err));
        throw err;
      }
    },
    
    /**
     * Gets all loaded resources
     */
    getAll: (): Partial<T> => resources,
    
    /**
     * Gets a specific resource if loaded
     */
    get: <K extends keyof T>(key: K): T[K] | undefined => resources[key],
    
    /**
     * Gets all errors
     */
    getErrors: (): Record<string, Error> => errors,
    
    /**
     * Resets the batch loader
     */
    reset: (): void => {
      Object.keys(resources).forEach(key => {
        delete resources[key as keyof T];
      });
      
      Object.keys(errors).forEach(key => {
        delete errors[key];
      });
    }
  };
}
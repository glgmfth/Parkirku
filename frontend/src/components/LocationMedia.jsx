import clsx from 'clsx'

export function LocationMedia({ location, className, eager = false }) {
  if (location?.cover_photo_url) {
    return (
      <img
        src={location.cover_photo_url}
        alt={`Foto lokasi ${location.name}`}
        width={800}
        height={600}
        loading={eager ? 'eager' : 'lazy'}
        className={clsx('h-full w-full object-cover', className)}
      />
    )
  }

  return (
    <div
      className={clsx('bay-lines flex h-full w-full items-center justify-center bg-stone-100', className)}
      role="img"
      aria-label={location?.name ? `Foto lokasi ${location.name} belum tersedia` : 'Foto lokasi belum tersedia'}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-stone-200">
        <img src="/brand/parkirku-mark.png" alt="" className="h-8 w-8 object-contain" loading="lazy" decoding="async" />
      </span>
    </div>
  )
}

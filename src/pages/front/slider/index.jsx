import React, { useEffect, useMemo, useState } from 'react'
import EventResults from 'components/eventResults'
import { AutoComplete, Select } from 'antd'
import {
  EnvironmentOutlined,
  SearchOutlined,
  ThunderboltFilled,
} from '@ant-design/icons'
import { useTranslation } from 'react-i18next'
import { useMediaQuery } from 'react-responsive'
import { BANNER } from 'assets'
import generalService from 'services/general.services'
import useCountryStateHook from 'hooks/useCountryStateHook'
import { eventTypeOption } from 'constants/options/eventTypeOption'

function Slider() {
  const { t } = useTranslation()
  const isPhone = useMediaQuery({ query: '(max-width: 767px)' })

  const { data: sliders, isLoading: isLoadingSliders, isFetched: slidersFetched } =
    generalService.useQueryGetActiveSliders()
  const { isLoadingProvince, provinceOption } = useCountryStateHook()

  // Filters applied to the inline results grid
  const [provinceId, setProvinceId] = useState(null)
  const [eventType, setEventType] = useState(null)
  const [appliedName, setAppliedName] = useState(null)

  // Event-name autocomplete
  const [nameInput, setNameInput] = useState('')
  const [currentSlide, setCurrentSlide] = useState(0)

  // Fetch a pool of events for name suggestions
  const suggestionPaging = useMemo(() => ({ size: 100, page: 0, search: [] }), [])
  const { data: suggestionData, refetch: refetchSuggestions } =
    generalService.useQueryGetAllEvents({
      paging: suggestionPaging,
      queryKey: ['homeEventSuggestions', suggestionPaging],
    })
  useEffect(() => {
    refetchSuggestions()
  }, [refetchSuggestions])

  const nameOptions = useMemo(() => {
    const list = suggestionData?.content || []
    const seen = new Set()
    const keyword = nameInput.trim().toLowerCase()
    return list
      .map((e) => e.name)
      .filter((name) => {
        if (!name || seen.has(name)) return false
        seen.add(name)
        return !keyword || name.toLowerCase().includes(keyword)
      })
      .slice(0, 8)
      .map((name) => ({ value: name }))
  }, [suggestionData, nameInput])

  // Hero banner images — avoid showing default BANNER until the query settles
  const images = useMemo(() => {
    if (sliders && sliders.length > 0) {
      return sliders.map((s) => s.imagePreviewUrl || BANNER)
    }
    if (slidersFetched) return [BANNER]
    return []
  }, [sliders, slidersFetched])

  useEffect(() => {
    if (images.length <= 1) return
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % images.length)
    }, 5000)
    return () => clearInterval(interval)
  }, [images.length])

  const handleSearch = (value) => {
    setAppliedName((value ?? nameInput).trim() || null)
  }

  const showHeroSkeleton = isLoadingSliders && images.length === 0

  // The first image sits in the flow at its natural ratio (w-full h-auto), so the banner is
  // always shown whole — no cropping on phones. Later slides are stacked over it and cover
  // the same box.
  const Hero = (
    <section className="relative overflow-hidden bg-gray-100">
      {showHeroSkeleton && (
        <div className="w-full aspect-[3/1] bg-gradient-to-br from-gray-200 to-gray-100 animate-pulse" />
      )}
      {images.map((img, index) => (
        <img
          key={`hero-bg-${index}`}
          src={img}
          alt=""
          className={`${index === 0 ? 'relative block w-full h-auto' : 'absolute inset-0 w-full h-full object-cover'} transition-opacity duration-1000`}
          style={{ opacity: index === currentSlide ? 1 : 0 }}
        />
      ))}
    </section>
  )

  const SearchBar = (
    // w-full: this sits in a flex column, where mx-auto alone shrinks it to its content, so the
    // box changed width every time a filter was picked.
    // Phones: two compact rows (province + type side by side, then the name) on see-through
    // glass that overlaps the banner's bottom edge; the banner itself is never cropped.
    <div className="w-full max-w-[360px] md:max-w-screen-xl mx-auto px-3 md:px-5 -mt-11 md:-mt-10 mb-3 md:mb-0 relative z-20">
      <div className="mobile-home-search bg-white/10 backdrop-blur-[6px] md:bg-white md:backdrop-blur-none border border-white/35 md:border-gray-200 rounded-2xl shadow-[0_8px_24px_rgba(15,23,42,0.12)] p-1.5 md:p-4 grid grid-cols-2 gap-1.5 md:flex md:flex-row md:gap-3 md:items-center">
        <Select
          placeholder={isPhone ? t('front.home.filterProvince') : t('front.event.selectProvince')}
          allowClear
          showSearch
          size="large"
          className="w-full min-w-0 md:flex-1"
          suffixIcon={<EnvironmentOutlined />}
          value={provinceId}
          options={provinceOption}
          disabled={isLoadingProvince}
          onChange={setProvinceId}
          filterOption={(input, option) => {
            const str = option.filterLabel || (typeof option.label === 'string' ? option.label : '')
            return str.toLowerCase().includes(input.toLowerCase())
          }}
        />
        <Select
          placeholder={isPhone ? t('front.home.filterType') : t('front.event.selectEventType')}
          allowClear
          size="large"
          className="w-full min-w-0 md:flex-1"
          suffixIcon={<ThunderboltFilled />}
          value={eventType}
          options={eventTypeOption}
          onChange={setEventType}
        />
        <div className="col-span-2 relative w-full md:flex-[2]">
          <AutoComplete
            className="home-search-ac w-full"
            size="large"
            value={nameInput}
            options={nameOptions}
            placeholder={t('front.home.searchEventName')}
            suffixIcon={null}
            onChange={setNameInput}
            onSelect={(value) => { setNameInput(value); handleSearch(value) }}
            onKeyDown={(e) => { if (e.key === 'Enter') handleSearch() }}
          />
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); handleSearch(); }}
            className="absolute right-1 top-1/2 -translate-y-1/2 z-10 h-8 px-3 bg-brand hover:bg-brand-dark text-white text-sm font-semibold rounded-lg md:rounded-md flex items-center gap-1.5 active:scale-95 transition-all shadow-sm"
          >
            <SearchOutlined />
            {t('general.search')}
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {Hero}
      {SearchBar}
      <div className="p-0 flex-1">
        <EventResults
          provinceId={provinceId}
          eventType={eventType}
          eventName={appliedName}
        />
      </div>
    </>
  )
}

export default Slider

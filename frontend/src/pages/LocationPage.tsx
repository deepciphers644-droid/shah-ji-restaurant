import {
  AlertCircle,
  Bike,
  CheckCircle2,
  ChevronDown,
  Clock,
  LocateFixed,
  MapPin,
  Navigation,
  ShoppingBag,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AreaSearchSelect,
  CityLandmarkIcon,
  LocationMapModal,
  LocationStageBackdrop,
  ShaGHeaderLogo,
} from '../components/location';
import { Button, Skeleton } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import { useLocationState } from '../hooks';
import {
  checkServiceabilityFromCatalog,
  getAreasFromCatalog,
  getBranchesFromCatalog,
  getCitiesFromCatalog,
  type BranchWithCoords,
  type ServiceabilityResult,
} from '../services/locationService';
import type { LocationMethod, OrderType } from '../types';

export function LocationPage() {
  const navigate = useNavigate();
  const { location: savedLocation, changeLocation } = useLocationState();
  const { zones, zonesSynced, branches, branchesSynced } = useCatalog();

  const cities = useMemo(
    () =>
      getCitiesFromCatalog(
        zonesSynced ? zones : [],
        branchesSynced ? branches : [],
        !zonesSynced && !branchesSynced,
      ),
    [zones, zonesSynced, branches, branchesSynced],
  );
  const allAreas = useMemo(
    () => getAreasFromCatalog(zonesSynced ? zones : [], undefined, !zonesSynced),
    [zones, zonesSynced],
  );
  const allBranches = useMemo(
    () =>
      getBranchesFromCatalog(
        branchesSynced ? branches : [],
        zonesSynced ? zones : [],
        undefined,
        null,
        !branchesSynced,
      ),
    [branches, branchesSynced, zones, zonesSynced],
  );

  const initialLoading = false;

  const [orderType, setOrderType] = useState<OrderType>(
    savedLocation?.orderType ?? 'delivery',
  );
  const [selectedCityId, setSelectedCityId] = useState<string>('');
  const [selectedAreaId, setSelectedAreaId] = useState<string>('');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [pinCoords, setPinCoords] = useState<[number, number] | null>(null);
  const [selectionMethod, setSelectionMethod] = useState<LocationMethod>('area-select');

  const [locating, setLocating] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoNotice, setGeoNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapModalOpen, setMapModalOpen] = useState(false);

  // Auto-select single city if catalog has exactly one city
  useEffect(() => {
    if (!initialLoading && cities.length === 1 && !selectedCityId) {
      setSelectedCityId(cities[0].id);
    }
  }, [cities, initialLoading, selectedCityId]);

  const selectedCity = useMemo(
    () => cities.find((c) => c.id === selectedCityId) ?? null,
    [cities, selectedCityId],
  );

  const cityAreas = useMemo(
    () => (selectedCityId ? allAreas.filter((a) => a.cityId === selectedCityId) : []),
    [allAreas, selectedCityId],
  );

  const cityBranches = useMemo(
    () => (selectedCityId ? allBranches.filter((b) => b.cityId === selectedCityId) : []),
    [allBranches, selectedCityId],
  );

  const selectedArea = useMemo(
    () => cityAreas.find((a) => a.id === selectedAreaId) ?? null,
    [cityAreas, selectedAreaId],
  );

  const selectedBranch = useMemo(
    () => cityBranches.find((b) => b.id === selectedBranchId) ?? null,
    [cityBranches, selectedBranchId],
  );

  const cityGridClass = useMemo(() => {
    if (cities.length <= 1) return 'grid-cols-1';
    if (cities.length === 2) return 'grid-cols-2';
    if (cities.length === 3) return 'grid-cols-3';
    return 'grid-cols-2 sm:grid-cols-4';
  }, [cities.length]);

  const handleOrderTypeChange = (nextType: OrderType) => {
    if (nextType === orderType) return;
    setOrderType(nextType);
    setSelectedAreaId('');
    setSelectedBranchId('');
    setPinCoords(null);
    setSelectionMethod('area-select');
    setGeoNotice(null);
    setMapError(null);
  };

  const handleCitySelect = (cityId: string) => {
    setSelectedCityId(cityId);
    setSelectedAreaId('');
    setSelectedBranchId('');
    setPinCoords(null);
    setSelectionMethod('area-select');
    setGeoNotice(null);
  };

  const requestCurrentCoords = useCallback(async (): Promise<{ lat: number; lng: number } | null> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const msg = 'Location detection is not supported by your browser. Please choose your city.';
      setGeoNotice({ type: 'error', text: msg });
      setMapError(msg);
      return null;
    }

    setLocating(true);
    setGeoNotice(null);
    setMapError(null);

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setUserCoords(coords);
          setLocating(false);
          resolve(coords);
        },
        (error) => {
          let msg = 'Unable to get your current location. Please choose your city.';
          if (error.code === error.PERMISSION_DENIED) {
            msg = 'Location permission was denied. Please choose your city below.';
          } else if (error.code === error.POSITION_UNAVAILABLE) {
            msg = 'Current location is unavailable right now. Please choose your city.';
          } else if (error.code === error.TIMEOUT) {
            msg = 'Location request timed out. Please try again or choose your city.';
          }
          setLocating(false);
          setGeoNotice({ type: 'error', text: msg });
          setMapError(msg);
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000,
        },
      );
    });
  }, []);

  const handleUseCurrentLocation = async () => {
    const coords = await requestCurrentCoords();
    if (!coords) return;

    if (orderType === 'delivery') {
      const result = checkServiceabilityFromCatalog(
        coords,
        allAreas,
        cities,
        zonesSynced ? 'Delivery coverage areas' : 'Sample coverage areas (demo)',
      );
      if (result.serviceable && result.city && result.area) {
        setSelectedCityId(result.city.id);
        setSelectedAreaId(result.area.id);
        setPinCoords([coords.lat, coords.lng]);
        setSelectionMethod('map');
        setGeoNotice({
          type: 'success',
          text: `Location detected: ${result.area.name}, ${result.city.name}.`,
        });
      } else {
        setGeoNotice({
          type: 'error',
          text: 'Not available at your current location. Please choose your city.',
        });
      }
      return;
    }

    const sortedBranches = getBranchesFromCatalog(
      branchesSynced ? branches : [],
      zonesSynced ? zones : [],
      undefined,
      coords,
      !branchesSynced,
    );
    const nearest = sortedBranches[0];
    if (nearest) {
      setSelectedCityId(nearest.cityId);
      setSelectedBranchId(nearest.id);
      setPinCoords([coords.lat, coords.lng]);
      setSelectionMethod('map');
      setGeoNotice({
        type: 'success',
        text: `Nearest outlet selected: ${nearest.name}${
          typeof nearest.distanceKm === 'number' ? ` (~${nearest.distanceKm} km away)` : ''
        }.`,
      });
    } else {
      setGeoNotice({
        type: 'error',
        text: 'Not available at your current location. Please choose your city.',
      });
    }
  };

  const handleConfirmDeliveryMap = (
    result: ServiceabilityResult,
    coords: [number, number],
  ) => {
    if (!result.serviceable || !result.city || !result.area) return;
    setSelectedCityId(result.city.id);
    setSelectedAreaId(result.area.id);
    setPinCoords(coords);
    setSelectionMethod('map');
    setGeoNotice({
      type: 'success',
      text: `Pin selected in ${result.area.name}, ${result.city.name}.`,
    });
    setMapModalOpen(false);
  };

  const handleConfirmPickupMap = (branch: BranchWithCoords) => {
    setSelectedCityId(branch.cityId);
    setSelectedBranchId(branch.id);
    setPinCoords([branch.lat, branch.lng]);
    setSelectionMethod('map');
    setGeoNotice({
      type: 'success',
      text: `Outlet selected: ${branch.name}.`,
    });
    setMapModalOpen(false);
  };

  const canSubmit =
    orderType === 'delivery'
      ? Boolean(selectedCity && selectedArea)
      : Boolean(selectedCity && selectedBranch);

  const handleSelectSubmit = () => {
    if (orderType === 'delivery') {
      if (!selectedCity || !selectedArea) return;
      changeLocation({
        orderType: 'delivery',
        method: selectionMethod,
        cityId: selectedCity.id,
        cityName: selectedCity.name,
        areaId: selectedArea.id,
        areaName: selectedArea.name,
        deliveryFee: selectedArea.deliveryFee,
        estimatedTimeMinutes: selectedArea.estimatedTimeMinutes,
        addressLabel: `${selectedCity.name}, ${selectedArea.name}`,
        lat: pinCoords ? pinCoords[0] : selectedArea.lat,
        lng: pinCoords ? pinCoords[1] : selectedArea.lng,
        updatedAt: new Date().toISOString(),
      });
      navigate('/menu');
      return;
    }

    if (!selectedBranch) return;
    changeLocation({
      orderType: 'pickup',
      method: selectionMethod,
      cityId: selectedBranch.cityId,
      cityName: selectedBranch.cityName,
      areaId: selectedBranch.areaId,
      areaName: selectedBranch.areaName,
      deliveryFee: 0,
      estimatedTimeMinutes: 30,
      branchId: selectedBranch.id,
      branchName: selectedBranch.name,
      branchAddress: selectedBranch.address,
      lat: selectedBranch.lat,
      lng: selectedBranch.lng,
      updatedAt: new Date().toISOString(),
    });
    navigate('/menu');
  };

  const branchAddressText = selectedBranch?.address?.trim() || 'to be provided';
  const branchHoursText = selectedBranch?.hours?.trim() || 'to be provided';
  const isDirectionsDisabled =
    !selectedBranch ||
    selectedBranch.directionsDisabled !== false ||
    !selectedBranch.address?.trim() ||
    /to be provided/i.test(selectedBranch.address);

  return (
    <div className="min-h-[100dvh] bg-ink relative overflow-x-hidden flex flex-col justify-start pt-3 pb-4 md:items-center md:justify-center md:p-5">
      <LocationStageBackdrop />

      {/* Mobile Top Tagline (hero JPG text sits off-frame on narrow portrait viewports) */}
      <div className="md:hidden relative z-10 px-4 pt-1 pb-2.5 text-center shrink-0">
        <p className="font-script text-[26px] leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
          <span className="text-on-primary">Delicious </span>
          <span className="text-warning">Food Always!</span>
        </p>
      </div>

      {/* Location Selection Card (Compact positioned sheet on mobile, centered 464px card on desktop) */}
      <main className="relative z-10 w-full max-w-[92vw] md:w-[464px] md:max-w-[464px] mx-auto mt-0 md:mt-0 mb-2 md:mb-0">
        <div className="bg-surface rounded-modal shadow-card-hover border border-cream/70 max-h-[calc(100dvh-5.5rem)] md:max-h-[calc(100dvh-2.5rem)] overflow-y-auto">
          {/* Compact Red Header Band with Centered Cream Badge Logo */}
          <header className="bg-primary px-5 py-2.5 flex items-center justify-center rounded-t-[23px]">
            <Link to="/menu" aria-label="Sha G Menu" className="inline-flex items-center justify-center">
              <ShaGHeaderLogo />
            </Link>
          </header>

          {/* Card Body */}
          <div className="p-4 sm:p-5 space-y-3">
            {initialLoading ? (
              <div className="space-y-3 py-1">
                <Skeleton className="h-6 w-48 mx-auto" />
                <Skeleton className="h-12 w-60 mx-auto rounded-pill" />
                <div className="grid grid-cols-2 gap-2">
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <Skeleton className="h-[68px] w-full" />
                  <Skeleton className="h-[68px] w-full" />
                  <Skeleton className="h-[68px] w-full" />
                  <Skeleton className="h-[68px] w-full" />
                </div>
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full rounded-pill" />
              </div>
            ) : (
              <>
                {/* Order Type Title + Segmented Toggle */}
                <div className="text-center space-y-2">
                  <h1 className="font-sans text-lg sm:text-xl font-bold text-ink normal-case tracking-tight leading-snug">
                    Select Your Order Type
                  </h1>

                  <div className="flex justify-center">
                    <div
                      role="group"
                      aria-label="Order type"
                      className="inline-flex items-center p-1 bg-cream border border-border rounded-pill"
                    >
                      <button
                        type="button"
                        aria-pressed={orderType === 'delivery'}
                        onClick={() => handleOrderTypeChange('delivery')}
                        className={`min-h-[40px] px-5 py-1.5 rounded-pill text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer ${
                          orderType === 'delivery'
                            ? 'bg-primary text-on-primary shadow-card'
                            : 'text-ink hover:text-primary'
                        }`}
                      >
                        <Bike className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Delivery</span>
                      </button>

                      <button
                        type="button"
                        aria-pressed={orderType === 'pickup'}
                        onClick={() => handleOrderTypeChange('pickup')}
                        className={`min-h-[40px] px-5 py-1.5 rounded-pill text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer ${
                          orderType === 'pickup'
                            ? 'bg-primary text-on-primary shadow-card'
                            : 'text-ink hover:text-primary'
                        }`}
                      >
                        <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Pick-Up</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* 1) Quick Location Option Buttons */}
                <div className="space-y-2">
                  <div className="flex flex-col sm:flex-row items-stretch gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      disabled={locating}
                      onClick={() => {
                        void handleUseCurrentLocation();
                      }}
                      className="flex-1 min-h-[48px] px-3 py-2 rounded-input border border-border bg-cream hover:border-primary/60 hover:bg-primary-soft/30 text-left flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                    >
                      <LocateFixed
                        className={`w-4 h-4 text-primary shrink-0 ${
                          locating ? 'animate-pulse' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-bold text-ink leading-tight">
                          {locating ? 'Finding location...' : 'Use Current Location'}
                        </span>
                        <span className="block text-[13px] text-muted leading-tight mt-0.5">
                          Find your location automatically
                        </span>
                      </span>
                    </button>

                    <span
                      aria-hidden="true"
                      className="flex items-center justify-center shrink-0 text-[13px] font-bold text-muted select-none px-0.5"
                    >
                      +
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setMapError(null);
                        setMapModalOpen(true);
                      }}
                      className="flex-1 min-h-[48px] px-3 py-2 rounded-input border border-border bg-cream hover:border-primary/60 hover:bg-primary-soft/30 text-left flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                    >
                      <MapPin className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-bold text-ink leading-tight">
                          {orderType === 'delivery' ? 'Choose from Map' : 'Nearest Outlet on Map'}
                        </span>
                        <span className="block text-[13px] text-muted leading-tight mt-0.5">
                          Pick a spot on the map
                        </span>
                      </span>
                    </button>
                  </div>

                  {geoNotice && (
                    <div
                      role={geoNotice.type === 'error' ? 'alert' : 'status'}
                      aria-live="polite"
                      className={`rounded-input border px-3 py-2 flex items-start gap-2 text-[13px] ${
                        geoNotice.type === 'error'
                          ? 'bg-primary-soft/50 border-danger/30 text-danger font-medium'
                          : 'bg-cream border-success/30 text-ink'
                      }`}
                    >
                      {geoNotice.type === 'error' ? (
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <CheckCircle2
                          className="w-4 h-4 text-success shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <span>{geoNotice.text}</span>
                    </div>
                  )}
                </div>

                {/* Thin OR Divider */}
                <div className="flex items-center gap-3" aria-hidden="true">
                  <span className="h-px flex-1 bg-border" />
                  <span className="text-[13px] font-semibold text-muted uppercase tracking-wider">
                    OR
                  </span>
                  <span className="h-px flex-1 bg-border" />
                </div>

                {/* 2) Data-Driven City Chips (shown in BOTH Delivery & Pick-Up) */}
                {cities.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-center text-[13px] sm:text-sm font-bold text-ink">
                      Please select your city
                    </p>

                    <div
                      role="radiogroup"
                      aria-label="Select city"
                      className={`grid ${cityGridClass} gap-2`}
                    >
                      {cities.map((city) => {
                        const isSelected = city.id === selectedCityId;
                        return (
                          <button
                            key={city.id}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => handleCitySelect(city.id)}
                            className={`h-[70px] min-h-[70px] px-1.5 py-1.5 rounded-input flex flex-col items-center justify-center gap-1 min-w-0 transition-all duration-150 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
                              isSelected
                                ? 'bg-primary-soft/60 border-2 border-primary ring-2 ring-[var(--color-accent,var(--color-warning))] text-ink shadow-card'
                                : 'bg-surface border border-border text-ink hover:border-primary/50 hover:bg-cream'
                            }`}
                          >
                            <CityLandmarkIcon
                              cityId={city.id}
                              className={`w-6 h-6 ${isSelected ? 'text-primary' : 'text-body'}`}
                            />
                            <span className="text-[13px] font-medium leading-tight truncate max-w-full">
                              {city.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3 & 4) Area / Outlet Dropdown + Result Message */}
                {orderType === 'delivery' ? (
                  <div className="space-y-2">
                    <AreaSearchSelect
                      areas={cityAreas}
                      selectedAreaId={selectedAreaId}
                      onSelect={(area) => {
                        setSelectedAreaId(area.id);
                        setPinCoords(null);
                        setSelectionMethod('area-select');
                        setGeoNotice(null);
                      }}
                      cityName={selectedCity?.name}
                      label="Select your area"
                      placeholder="Select your area"
                      disabled={!selectedCityId}
                      openUpward
                    />

                    <div aria-live="polite" className="min-h-[58px] flex items-stretch">
                      {selectedArea ? (
                        <div className="w-full rounded-input border border-success/30 bg-cream px-3 py-2 flex flex-col justify-center space-y-0.5">
                          <p className="flex items-start gap-2 text-[13px] font-bold text-ink leading-snug">
                            <CheckCircle2
                              className="w-4 h-4 text-success shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>Delivery available in {selectedArea.name}</span>
                          </p>
                          <p className="text-[13px] text-body pl-6 leading-snug">
                            Delivery fee Rs. {selectedArea.deliveryFee}, estimated time about{' '}
                            {selectedArea.estimatedTimeMinutes} mins (sample values)
                          </p>
                        </div>
                      ) : (
                        <div className="w-full rounded-input border border-dashed border-border bg-cream/60 px-3 py-2 flex items-center text-[13px] text-muted">
                          {selectedCityId
                            ? 'Choose your delivery area above to view fee and estimated time.'
                            : 'Select a city and delivery area to continue.'}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="w-full space-y-1">
                      <label
                        htmlFor="pickup-outlet-select"
                        className="block text-[13px] sm:text-sm font-bold text-ink"
                      >
                        Select pick-up outlet
                      </label>
                      <div className="relative">
                        <select
                          id="pickup-outlet-select"
                          disabled={!selectedCityId}
                          value={selectedBranchId}
                          onChange={(e) => {
                            setSelectedBranchId(e.target.value);
                            setPinCoords(null);
                            setSelectionMethod('area-select');
                            setGeoNotice(null);
                          }}
                          className={`w-full min-h-[48px] appearance-none rounded-input border pl-3.5 pr-10 py-2 text-sm sm:text-base transition-colors duration-150 ease-out focus:outline-none focus:ring-2 focus:ring-primary/25 ${
                            !selectedCityId
                              ? 'bg-cream border-border text-muted opacity-75 cursor-not-allowed'
                              : selectedBranchId
                                ? 'bg-surface border-border text-ink font-medium focus:border-primary cursor-pointer'
                                : 'bg-surface border-border text-muted focus:border-primary cursor-pointer'
                          }`}
                        >
                          <option value="">Select pick-up outlet</option>
                          {cityBranches.map((branch) => (
                            <option key={branch.id} value={branch.id}>
                              {branch.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-4 h-4 text-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    <div aria-live="polite" className="min-h-[68px] flex items-stretch">
                      {selectedBranch ? (
                        <div className="w-full rounded-input border border-border bg-cream px-3 py-2 flex flex-col justify-center space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[13px] font-bold text-ink leading-snug">
                              {selectedBranch.name}
                            </p>
                            <button
                              type="button"
                              disabled={isDirectionsDisabled}
                              aria-disabled={isDirectionsDisabled}
                              className="inline-flex items-center gap-1 shrink-0 px-2.5 py-1 rounded-pill border border-border bg-surface text-[13px] font-medium text-muted opacity-60 cursor-not-allowed"
                            >
                              <Navigation className="w-3 h-3" aria-hidden="true" />
                              <span>Get Directions</span>
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-body leading-snug">
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin
                                className="w-3.5 h-3.5 text-primary shrink-0"
                                aria-hidden="true"
                              />
                              <span>{branchAddressText}</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Clock
                                className="w-3.5 h-3.5 text-primary shrink-0"
                                aria-hidden="true"
                              />
                              <span>{branchHoursText}</span>
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="w-full rounded-input border border-dashed border-border bg-cream/60 px-3 py-2 flex items-center text-[13px] text-muted">
                          {selectedCityId
                            ? 'Choose an outlet above to view pick-up details.'
                            : 'Select a city and pick-up outlet to continue.'}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Full-Width Primary Select Button */}
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={!canSubmit}
                  onClick={handleSelectSubmit}
                  className="min-h-[48px]"
                >
                  Select
                </Button>

                <p className="text-center text-xs text-muted leading-none">
                  Sample coverage areas (demo)
                </p>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Map Modal (Desktop large modal / Mobile full-screen sheet) */}
      <LocationMapModal
        open={mapModalOpen}
        mode={orderType}
        city={selectedCity}
        cities={cities}
        areas={allAreas}
        branches={selectedCityId ? cityBranches : allBranches}
        initialPin={pinCoords}
        initialBranchId={selectedBranchId}
        userCoords={userCoords}
        locating={locating}
        locationError={mapError}
        onLocateMe={requestCurrentCoords}
        onClose={() => setMapModalOpen(false)}
        onConfirmDelivery={handleConfirmDeliveryMap}
        onConfirmPickup={handleConfirmPickupMap}
      />
    </div>
  );
}

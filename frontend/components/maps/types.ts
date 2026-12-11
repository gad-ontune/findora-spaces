export type MapMarker = {
  id: string;
  title: string;
  rent: number | null;
  listing_type?: "rent" | "sale";
  latitude: number;
  longitude: number;
  href: string;
  featured?: boolean;
};

export type PropertyMapProps = {
  markers: MapMarker[];
  className?: string;
  styleUrl?: string;
  approximateRadiusM?: number;
  singleMarker?: boolean;
};

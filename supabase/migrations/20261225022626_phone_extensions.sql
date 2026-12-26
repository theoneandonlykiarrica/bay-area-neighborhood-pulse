alter table public.listings
  drop constraint listings_phone_check,
  add constraint listings_phone_check
    check (phone ~ '^([0-9+(][0-9 ()+.-]{2,24}(([xX]|[eE]xt\.?) ?[0-9]{1,6})?)?$');

begin;

-- Keep YearID as the stable reference for every roster and round.
alter table golf.years
  drop constraint "years_Label_key",
  add constraint unique_team_year unique ("TeamType", "Label");

update golf.years set "Label" = '2026'
where "TeamType" = 'Junior High' and "Label" = '2026 JR HIGH';

alter table golf.years
  add constraint four_digit_year check ("Label" ~ '^[1-9][0-9]{3}$');

commit;

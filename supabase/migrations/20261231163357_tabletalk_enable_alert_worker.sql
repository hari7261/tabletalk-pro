select cron.schedule('tabletalk-notify','15 seconds','select tt_private.alert_tick()');

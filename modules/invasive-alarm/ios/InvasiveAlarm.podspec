Pod::Spec.new do |s|
  s.name           = 'InvasiveAlarm'
  s.version        = '1.0.0'
  s.summary        = 'Testigo native alarm scheduler (AlarmKit / UNUserNotificationCenter) and WidgetKit bridge'
  s.homepage       = 'https://github.com/manuelperoza-prog/testigo'
  s.license        = 'MIT'
  s.author         = 'Testigo'
  s.platforms      = { :ios => '15.1' }
  s.source         = { :path => '.' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files   = '**/*.swift'
end

# Expand version placeholders in configured CDN URLs. No network or file access.
Jekyll::Hooks.register :site, :after_init do |site|
  site.config.fetch('third_party_libraries', {}).each_value do |library|
    next unless library.is_a?(Hash) && library.key?('version')

    version = library.fetch('version').to_s
    expand = ->(url) { url.gsub('{{version}}') { version } }
    library.fetch('url', {}).transform_values! do |url|
      url.is_a?(Hash) ? url.transform_values(&expand) : expand.call(url)
    end
  end
end

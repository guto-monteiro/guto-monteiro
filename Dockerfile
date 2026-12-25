FROM ruby:4.0.9-slim-trixie@sha256:d8cb2c0714bdaba0f318af897a01d2dbde3cfa8e62d47e99cea55feb13c0e90d

RUN apt-get update \
 && apt-get install -y --no-install-recommends build-essential git imagemagick libssl-dev pkg-config zlib1g-dev \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --create-home --uid 1000 --shell /bin/bash jekyll

ENV BUNDLE_FROZEN=true \
    JEKYLL_ENV=development \
    LANG=C.UTF-8
WORKDIR /srv/jekyll
COPY Gemfile Gemfile.lock ./
RUN gem install --no-document bundler -v 2.6.9 \
 && bundle install --retry 3 \
 && chmod -R go-w /usr/local/bundle
COPY --chmod=755 bin/entry_point.sh /usr/local/bin/jekyll-preview

USER jekyll
EXPOSE 8080 35729
CMD ["jekyll-preview", "--destination", "/tmp/jekyll-site"]

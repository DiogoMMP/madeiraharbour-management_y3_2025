using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.Http;
using Microsoft.OpenApi.Models;
using Swashbuckle.AspNetCore.SwaggerGen;

namespace Api.Swagger
{
    /// <summary>
    /// Operation filter that maps controller actions that accept form-bound parameters (including IFormFile)
    /// into a multipart/form-data request body schema so Swashbuckle can generate the operation correctly.
    /// </summary>
    public class FormFileOperationFilter : IOperationFilter
    {
        public void Apply(OpenApiOperation operation, OperationFilterContext context)
        {
            if (operation == null || context == null) return;

            var apiDesc = context.ApiDescription;
            if (apiDesc == null) return;

            // Find parameters that are bound from form data
            var formParams = apiDesc.ParameterDescriptions
                .Where(pd => pd.Source == BindingSource.Form || pd.CustomAttributes().Any(a => a.GetType().Name == "FromFormAttribute"))
                .ToList();

            if (!formParams.Any()) return;

            // Build schema properties for the multipart/form-data
            var props = new Dictionary<string, OpenApiSchema>(StringComparer.OrdinalIgnoreCase);

            var methodParams = context.MethodInfo?.GetParameters() ?? Array.Empty<ParameterInfo>();

            foreach (var pd in formParams)
            {
                var name = pd.Name;
                var paramInfo = methodParams.FirstOrDefault(p => string.Equals(p.Name, name, StringComparison.OrdinalIgnoreCase));

                if (paramInfo != null)
                {
                    var pType = paramInfo.ParameterType;
                    // Handle single file and collections
                    if (typeof(IFormFile).IsAssignableFrom(pType) || (pType.IsGenericType && typeof(IEnumerable<>).IsAssignableFrom(pType.GetGenericTypeDefinition()) && typeof(IFormFile).IsAssignableFrom(pType.GetGenericArguments()[0])))
                    {
                        props[name] = new OpenApiSchema { Type = "string", Format = "binary" };
                    }
                    else if (typeof(IEnumerable<IFormFile>).IsAssignableFrom(pType))
                    {
                        props[name] = new OpenApiSchema { Type = "array", Items = new OpenApiSchema { Type = "string", Format = "binary" } };
                    }
                    else
                    {
                        // Regular form fields -> treat as string by default
                        props[name] = new OpenApiSchema { Type = "string" };
                    }
                }
                else
                {
                    // No parameter reflection info - default to string
                    props[name] = new OpenApiSchema { Type = "string" };
                }

                // Remove the parameter from the operation.parameters list so it doesn't appear twice
                if (operation.Parameters != null)
                {
                    var existingParam = operation.Parameters.FirstOrDefault(op => string.Equals(op.Name, name, StringComparison.OrdinalIgnoreCase));
                    if (existingParam != null)
                    {
                        operation.Parameters.Remove(existingParam);
                    }
                }
            }

            // Ensure operation.RequestBody exists and set multipart/form-data
            operation.RequestBody = operation.RequestBody ?? new OpenApiRequestBody();
            operation.RequestBody.Content = operation.RequestBody.Content ?? new Dictionary<string, OpenApiMediaType>();

            var mediaType = new OpenApiMediaType
            {
                Schema = new OpenApiSchema
                {
                    Type = "object",
                    Properties = props
                }
            };

            operation.RequestBody.Content["multipart/form-data"] = mediaType;
        }
    }
}
